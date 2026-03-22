const express = require('express');
const { PrismaClient } = require('@prisma/client');
const authenticateToken = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

router.get('/progress', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    console.log('Loading progress for user:', userId);

    // Simple queries without complex includes
    const totalTasks = await prisma.task.count({ where: { userId } });
    const completedTasks = await prisma.task.count({ where: { userId, status: 'COMPLETED' } });
    const inProgressTasks = await prisma.task.count({ where: { userId, status: 'IN_PROGRESS' } });
    const overdueTasks = await prisma.task.count({
      where: {
        userId,
        deadline: { lt: new Date() },
        status: { not: 'COMPLETED' }
      }
    });

    console.log('Task counts:', { totalTasks, completedTasks, inProgressTasks, overdueTasks });

    // Get progress without include for now
    const recentProgress = await prisma.progress.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    console.log('Recent progress count:', recentProgress.length);

    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks * 100).toFixed(1) : 0;

    res.json({
      stats: {
        total: totalTasks,
        completed: completedTasks,
        inProgress: inProgressTasks,
        overdue: overdueTasks,
        completionRate: parseFloat(completionRate)
      },
      recentProgress: recentProgress.map(p => ({
        ...p,
        task: { title: 'Task ' + p.taskId } // Simple fallback
      }))
    });
  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

router.get('/motivation', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    const motivationMessages = await prisma.motivationMessage.findMany({
      where: { active: true },
      orderBy: { id: 'asc' }
    });

    if (motivationMessages.length === 0) {
      await prisma.motivationMessage.createMany({
        data: [
          { message: "You're doing great! Every step forward is progress." },
          { message: "Believe in yourself! You're capable of amazing things." },
          { message: "Small progress is still progress. Keep going!" },
          { message: "Your hard work will pay off. Stay focused!" },
          { message: "Take it one task at a time. You've got this!" },
          { message: "Success is the sum of small efforts repeated daily." },
          { message: "You're stronger than you think. Keep pushing forward!" },
          { message: "Every expert was once a beginner. Keep learning!" },
          { message: "Your future self will thank you for the work you're doing today." },
          { message: "Progress, not perfection. You're on the right track!" }
        ]
      });

      const messages = await prisma.motivationMessage.findMany({
        where: { active: true }
      });
      return res.json(messages);
    }

    const randomIndex = Math.floor(Math.random() * motivationMessages.length);
    const selectedMessage = motivationMessages[randomIndex];

    await prisma.notification.create({
      data: {
        title: 'Daily Motivation',
        message: selectedMessage.message,
        type: 'MOTIVATION',
        userId
      }
    });

    res.json(selectedMessage);
  } catch (error) {
    console.error('Get motivation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/achievements', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    console.log('Loading achievements for user:', userId);

    // Simple queries
    const completedTasks = await prisma.task.count({ where: { userId, status: 'COMPLETED' } });
    const totalExercises = await prisma.exercise.count({ where: { userId, completed: true } });
    const stressEntries = await prisma.stressLevel.count({ where: { userId } });

    console.log('Counts:', { completedTasks, totalExercises, stressEntries });

    const achievements = [];

    if (completedTasks >= 1) achievements.push({ name: 'First Task Complete', description: 'Completed your first task!', earned: true });
    if (completedTasks >= 5) achievements.push({ name: 'Task Master', description: 'Completed 5 tasks', earned: false });
    if (completedTasks >= 10) achievements.push({ name: 'Productivity Pro', description: 'Completed 10 tasks', earned: false });
    if (totalExercises >= 1) achievements.push({ name: 'Wellness Beginner', description: 'Completed your first exercise', earned: false });
    if (totalExercises >= 5) achievements.push({ name: 'Wellness Warrior', description: 'Completed 5 exercises', earned: false });
    if (stressEntries >= 1) achievements.push({ name: 'Self-Aware', description: 'Started tracking your wellness', earned: false });
    if (stressEntries >= 7) achievements.push({ name: 'Consistent Tracker', description: '7 days of wellness tracking', earned: false });

    // Simple streak calculation
    const currentStreak = 0;

    if (currentStreak >= 3) achievements.push({ name: 'On a Roll', description: '3 day streak!', earned: false });
    if (currentStreak >= 7) achievements.push({ name: 'Week Warrior', description: '7 day streak!', earned: false });

    res.json({ achievements, currentStreak });
  } catch (error) {
    console.error('Get achievements error:', error);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

async function calculateStreak(userId) {
  const progress = await prisma.progress.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 30
  });

  if (progress.length === 0) return 0;

  const uniqueDays = new Set(
    progress.map(p => p.createdAt.toDateString())
  );

  let streak = 0;
  const today = new Date();
  
  for (let i = 0; i < 30; i++) {
    const checkDate = new Date(today);
    checkDate.setDate(today.getDate() - i);
    
    if (uniqueDays.has(checkDate.toDateString())) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }

  return streak;
}

router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { days = 30 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const [tasksCompleted, exercisesCompleted, stressEntries, avgStress] = await Promise.all([
      prisma.progress.count({
        where: {
          userId,
          createdAt: { gte: startDate },
          completed: true
        }
      }),
      prisma.exercise.count({
        where: {
          userId,
          completed: true,
          createdAt: { gte: startDate }
        }
      }),
      prisma.stressLevel.count({
        where: {
          userId,
          createdAt: { gte: startDate }
        }
      }),
      prisma.stressLevel.aggregate({
        where: {
          userId,
          createdAt: { gte: startDate }
        },
        _avg: { level: true }
      })
    ]);

    const weeklyStats = await getWeeklyStats(userId, parseInt(days));

    res.json({
      period: `Last ${days} days`,
      tasksCompleted,
      exercisesCompleted,
      stressEntries,
      avgStressLevel: avgStress._avg.level || 0,
      weeklyStats
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function getWeeklyStats(userId, days) {
  const weeks = Math.ceil(days / 7);
  const weeklyData = [];

  for (let i = 0; i < weeks; i++) {
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - (i * 7) - 6);
    weekStart.setHours(0, 0, 0, 0);
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const [tasks, exercises] = await Promise.all([
      prisma.progress.count({
        where: {
          userId,
          createdAt: { gte: weekStart, lte: weekEnd },
          completed: true
        }
      }),
      prisma.exercise.count({
        where: {
          userId,
          completed: true,
          createdAt: { gte: weekStart, lte: weekEnd }
        }
      })
    ]);

    weeklyData.unshift({
      week: `Week ${i + 1}`,
      tasksCompleted: tasks,
      exercisesCompleted: exercises
    });
  }

  return weeklyData;
}

module.exports = router;
