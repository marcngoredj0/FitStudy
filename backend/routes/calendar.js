const express = require('express');
const { PrismaClient } = require('@prisma/client');
const authenticateToken = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

router.get('/calendar', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { start, end } = req.query;

    const startDate = start ? new Date(start) : new Date();
    const endDate = end ? new Date(end) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const tasks = await prisma.task.findMany({
      where: {
        userId,
        deadline: {
          gte: startDate,
          lte: endDate
        }
      },
      orderBy: { deadline: 'asc' }
    });

    const calendarEvents = tasks.map(task => ({
      id: task.id,
      title: task.title,
      date: task.deadline,
      type: 'task',
      priority: task.priority,
      status: task.status,
      description: task.description
    }));

    res.json(calendarEvents);
  } catch (error) {
    console.error('Get calendar error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/week', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { weekOffset = 0 } = req.query;

    const today = new Date();
    const currentDay = today.getDay();
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - currentDay + (weekOffset * 7));
    weekStart.setHours(0, 0, 0, 0);
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const tasks = await prisma.task.findMany({
      where: {
        userId,
        OR: [
          {
            deadline: {
              gte: weekStart,
              lte: weekEnd
            }
          },
          {
            createdAt: {
              gte: weekStart,
              lte: weekEnd
            },
            status: 'COMPLETED'
          }
        ]
      },
      orderBy: { deadline: 'asc' }
    });

    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const dayDate = new Date(weekStart);
      dayDate.setDate(weekStart.getDate() + i);
      
      const dayTasks = tasks.filter(task => {
        if (!task.deadline) return false;
        const taskDate = new Date(task.deadline);
        return taskDate.toDateString() === dayDate.toDateString();
      });

      weekDays.push({
        date: dayDate,
        dayName: dayDate.toLocaleDateString('en-US', { weekday: 'long' }),
        tasks: dayTasks,
        taskCount: dayTasks.length,
        completedCount: dayTasks.filter(t => t.status === 'COMPLETED').length
      });
    }

    res.json(weekDays);
  } catch (error) {
    console.error('Get week view error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/overview', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    const weekFromNow = new Date(today);
    weekFromNow.setDate(today.getDate() + 7);

    const [todayTasks, upcomingTasks, overdueTasks, completedTasks] = await Promise.all([
      prisma.task.count({
        where: {
          userId,
          deadline: {
            gte: today,
            lt: tomorrow
          },
          status: {
            not: 'COMPLETED'
          }
        }
      }),
      prisma.task.count({
        where: {
          userId,
          deadline: {
            gte: tomorrow,
            lte: weekFromNow
          },
          status: {
            not: 'COMPLETED'
          }
        }
      }),
      prisma.task.count({
        where: {
          userId,
          deadline: {
            lt: today
          },
          status: {
            not: 'COMPLETED'
          }
        }
      }),
      prisma.task.count({
        where: {
          userId,
          status: 'COMPLETED'
        }
      })
    ]);

    const recentTasks = await prisma.task.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5
    });

    res.json({
      overview: {
        today: todayTasks,
        thisWeek: upcomingTasks,
        overdue: overdueTasks,
        completed: completedTasks
      },
      recentTasks
    });
  } catch (error) {
    console.error('Get overview error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/deadlines', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { days = 30 } = req.query;

    const deadlineDate = new Date();
    deadlineDate.setDate(deadlineDate.getDate() + parseInt(days));

    const tasks = await prisma.task.findMany({
      where: {
        userId,
        deadline: {
          lte: deadlineDate
        },
        status: {
          not: 'COMPLETED'
        }
      },
      orderBy: { deadline: 'asc' },
      take: 20
    });

    const tasksWithDaysUntil = tasks.map(task => {
      const daysUntil = Math.ceil((new Date(task.deadline) - new Date()) / (1000 * 60 * 60 * 24));
      return {
        ...task,
        daysUntil,
        urgency: daysUntil <= 3 ? 'high' : daysUntil <= 7 ? 'medium' : 'low'
      };
    });

    res.json(tasksWithDaysUntil);
  } catch (error) {
    console.error('Get deadlines error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
