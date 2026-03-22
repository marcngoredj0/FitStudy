const express = require('express');
const { PrismaClient } = require('@prisma/client');
const authenticateToken = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

const checkTeacherRole = (req, res, next) => {
  if (req.user.role !== 'TEACHER' && req.user.role !== 'COUNSELOR') {
    return res.status(403).json({ error: 'Access denied. Teacher or Counselor role required.' });
  }
  next();
};

router.get('/overview', authenticateToken, checkTeacherRole, async (req, res) => {
  try {
    const [totalStudents, activeStudents, totalTasks, completedTasks] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT' } }),
      prisma.user.count({
        where: {
          role: 'STUDENT',
          tasks: {
            some: {
              createdAt: {
                gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
              }
            }
          }
        }
      }),
      prisma.task.count({
        where: {
          user: { role: 'STUDENT' }
        }
      }),
      prisma.task.count({
        where: {
          user: { role: 'STUDENT' },
          status: 'COMPLETED'
        }
      })
    ]);

    const avgCompletionRate = totalTasks > 0 ? (completedTasks / totalTasks * 100).toFixed(1) : 0;

    res.json({
      totalStudents,
      activeStudents,
      totalTasks,
      completedTasks,
      avgCompletionRate: parseFloat(avgCompletionRate)
    });
  } catch (error) {
    console.error('Teacher overview error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/students', authenticateToken, checkTeacherRole, async (req, res) => {
  try {
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        _count: {
          tasks: true,
          exercises: true,
          stressLevels: true
        }
      },
      orderBy: { name: 'asc' }
    });

    const studentsWithStats = await Promise.all(
      students.map(async (student) => {
        const [completedTasks, overdueTasks, recentStress] = await Promise.all([
          prisma.task.count({
            where: {
              userId: student.id,
              status: 'COMPLETED'
            }
          }),
          prisma.task.count({
            where: {
              userId: student.id,
              deadline: { lt: new Date() },
              status: { not: 'COMPLETED' }
            }
          }),
          prisma.stressLevel.findFirst({
            where: { userId: student.id },
            orderBy: { createdAt: 'desc' }
          })
        ]);

        return {
          ...student,
          completedTasks,
          overdueTasks,
          recentStressLevel: recentStress?.level || null,
          completionRate: student._count.tasks > 0 ? 
            (completedTasks / student._count.tasks * 100).toFixed(1) : 0
        };
      })
    );

    res.json(studentsWithStats);
  } catch (error) {
    console.error('Get students error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/students/:id/details', authenticateToken, checkTeacherRole, async (req, res) => {
  try {
    const { id } = req.params;

    const student = await prisma.user.findFirst({
      where: { id: parseInt(id), role: 'STUDENT' },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true
      }
    });

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const [tasks, exercises, stressLevels, recentProgress] = await Promise.all([
      prisma.task.findMany({
        where: { userId: student.id },
        orderBy: { createdAt: 'desc' },
        take: 20
      }),
      prisma.exercise.findMany({
        where: { userId: student.id },
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      prisma.stressLevel.findMany({
        where: { userId: student.id },
        orderBy: { createdAt: 'desc' },
        take: 30
      }),
      prisma.progress.findMany({
        where: { userId: student.id },
        include: { task: true },
        orderBy: { createdAt: 'desc' },
        take: 15
      })
    ]);

    const taskStats = {
      total: tasks.length,
      completed: tasks.filter(t => t.status === 'COMPLETED').length,
      inProgress: tasks.filter(t => t.status === 'IN_PROGRESS').length,
      overdue: tasks.filter(t => 
        t.deadline && new Date(t.deadline) < new Date() && t.status !== 'COMPLETED'
      ).length
    };

    const exerciseStats = {
      total: exercises.length,
      completed: exercises.filter(e => e.completed).length,
      totalMinutes: Math.floor(
        exercises.filter(e => e.completed).reduce((sum, e) => sum + e.duration, 0) / 60
      )
    };

    const stressStats = stressLevels.length > 0 ? {
      avgLevel: (stressLevels.reduce((sum, s) => sum + s.level, 0) / stressLevels.length).toFixed(1),
      avgFocus: (stressLevels.reduce((sum, s) => sum + s.focus, 0) / stressLevels.length).toFixed(1),
      entries: stressLevels.length
    } : { avgLevel: 0, avgFocus: 0, entries: 0 };

    res.json({
      student,
      taskStats,
      exerciseStats,
      stressStats,
      recentActivity: {
        tasks,
        exercises,
        stressLevels,
        progress: recentProgress
      }
    });
  } catch (error) {
    console.error('Get student details error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/analytics', authenticateToken, checkTeacherRole, async (req, res) => {
  try {
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      include: {
        tasks: true,
        stressLevels: true,
        exercises: true
      }
    });

    const atRiskStudents = students.filter(student => {
      const completedTasks = student.tasks.filter(t => t.status === 'COMPLETED').length;
      const totalTasks = student.tasks.length;
      const completionRate = totalTasks > 0 ? completedTasks / totalTasks : 0;
      const avgStress = student.stressLevels.length > 0 
        ? student.stressLevels.reduce((sum, s) => sum + s.level, 0) / student.stressLevels.length 
        : 0;
      
      // At risk if completion rate < 50% or stress > 7
      return completionRate < 0.5 || avgStress > 7;
    });

    res.json({ atRiskStudents });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/deadlines', authenticateToken, checkTeacherRole, async (req, res) => {
  try {
    const { filter = 'all', studentId } = req.query;
    
    let whereClause = {
      user: { role: 'STUDENT' },
      deadline: { not: null }
    };

    // Apply filters
    if (filter === 'today') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      whereClause.deadline = {
        gte: today,
        lt: tomorrow
      };
    } else if (filter === 'week') {
      const today = new Date();
      const nextWeek = new Date(today);
      nextWeek.setDate(nextWeek.getDate() + 7);
      whereClause.deadline = {
        gte: today,
        lte: nextWeek
      };
    } else if (filter === 'overdue') {
      whereClause.deadline = {
        lt: new Date()
      };
      whereClause.status = {
        not: 'COMPLETED'
      };
    }

    if (studentId && studentId !== 'all') {
      whereClause.userId = parseInt(studentId);
    }

    const tasks = await prisma.task.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            name: true,
            email: true
          }
        }
      },
      orderBy: { deadline: 'asc' }
    });

    res.json(tasks);
  } catch (error) {
    console.error('Deadlines error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/behavior-reports', authenticateToken, checkTeacherRole, async (req, res) => {
  try {
    const { period = 30 } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    // Get all students with their data
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      include: {
        tasks: {
          where: {
            createdAt: { gte: startDate }
          }
        },
        exercises: {
          where: {
            createdAt: { gte: startDate },
            completed: true
          }
        }
      }
    });

    // Calculate behavior metrics
    const totalTasks = students.reduce((sum, s) => sum + s.tasks.length, 0);
    const completedTasks = students.reduce((sum, s) => 
      sum + s.tasks.filter(t => t.status === 'COMPLETED').length, 0);
    const totalExercises = students.reduce((sum, s) => sum + s.exercises.length, 0);
    const activeStudents = students.filter(s => s.tasks.length > 0).length;
    
    const avgCompletionRate = totalTasks > 0 ? (completedTasks / totalTasks * 100) : 0;
    const avgStudyTime = totalExercises > 0 && activeStudents > 0 ? (totalExercises * 0.5 / activeStudents) : 0; // Assuming 30min per exercise

    // Generate daily trends
    const trends = [];
    for (let i = parseInt(period) - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const dayTasks = students.reduce((sum, s) => 
        sum + s.tasks.filter(t => 
          t.createdAt >= date && t.createdAt < nextDate
        ).length, 0);
      
      const dayCompleted = students.reduce((sum, s) => 
        sum + s.tasks.filter(t => 
          t.status === 'COMPLETED' && 
          t.createdAt >= date && t.createdAt < nextDate
        ).length, 0);
      
      const dayCompletionRate = dayTasks > 0 ? (dayCompleted / dayTasks * 100) : 0;
      const dayStudyTime = dayCompleted * 0.5; // 30min per completed task
      
      trends.push({
        date: date.toISOString().split('T')[0],
        completionRate: Math.round(dayCompletionRate),
        studyTime: Math.round(dayStudyTime * 10) / 10
      });
    }

    res.json({
      overview: {
        avgCompletionRate: Math.round(avgCompletionRate),
        totalTasks,
        activeStudents,
        avgStudyTime: Math.round(avgStudyTime * 10) / 10
      },
      trends
    });
  } catch (error) {
    console.error('Behavior reports error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/wellness-reports', authenticateToken, checkTeacherRole, async (req, res) => {
  try {
    const { period = 30 } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    // Get all students with their wellness data
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      include: {
        stressLevels: {
          where: {
            createdAt: { gte: startDate }
          },
          orderBy: { createdAt: 'asc' }
        }
      }
    });

    // Calculate wellness metrics
    const allStressLevels = students.flatMap(s => s.stressLevels);
    const totalEntries = allStressLevels.length;
    const avgStress = totalEntries > 0 
      ? allStressLevels.reduce((sum, s) => sum + s.level, 0) / totalEntries 
      : 0;
    const avgFocus = totalEntries > 0 
      ? allStressLevels.reduce((sum, s) => sum + s.focus, 0) / totalEntries 
      : 0;
    
    const studentsAtRisk = students.filter(student => {
      if (student.stressLevels.length === 0) return false;
      const studentAvgStress = student.stressLevels.reduce((sum, s) => sum + s.level, 0) / student.stressLevels.length;
      return studentAvgStress > 7;
    }).length;

    // Generate daily wellness trends
    const trends = [];
    for (let i = parseInt(period) - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const dayEntries = allStressLevels.filter(s => 
        s.createdAt >= date && s.createdAt < nextDate
      );
      
      const dayAvgStress = dayEntries.length > 0 
        ? dayEntries.reduce((sum, s) => sum + s.level, 0) / dayEntries.length 
        : 0;
      const dayAvgFocus = dayEntries.length > 0 
        ? dayEntries.reduce((sum, s) => sum + s.focus, 0) / dayEntries.length 
        : 0;
      
      trends.push({
        date: date.toISOString().split('T')[0],
        avgStress: Math.round(dayAvgStress * 10) / 10,
        avgFocus: Math.round(dayAvgFocus * 10) / 10
      });
    }

    res.json({
      summary: {
        avgStress: Math.round(avgStress * 10) / 10,
        avgFocus: Math.round(avgFocus * 10) / 10,
        totalEntries,
        studentsAtRisk
      },
      trends
    });
  } catch (error) {
    console.error('Wellness reports error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function getTaskTrends(startDate) {
  const tasks = await prisma.task.findMany({
    where: {
      user: { role: 'STUDENT' },
      createdAt: { gte: startDate }
    },
    include: { user: true }
  });

  const weeklyData = {};
  tasks.forEach(task => {
    const week = getWeekKey(task.createdAt);
    if (!weeklyData[week]) {
      weeklyData[week] = { created: 0, completed: 0, students: new Set() };
    }
    weeklyData[week].created++;
    if (task.status === 'COMPLETED') weeklyData[week].completed++;
    weeklyData[week].students.add(task.userId);
  });

  return Object.keys(weeklyData).map(week => ({
    week,
    tasksCreated: weeklyData[week].created,
    tasksCompleted: weeklyData[week].completed,
    activeStudents: weeklyData[week].students.size
  }));
}

async function getStressTrends(startDate) {
  const stressLevels = await prisma.stressLevel.findMany({
    where: {
      user: { role: 'STUDENT' },
      createdAt: { gte: startDate }
    },
    include: { user: true }
  });

  const weeklyData = {};
  stressLevels.forEach(entry => {
    const week = getWeekKey(entry.createdAt);
    if (!weeklyData[week]) {
      weeklyData[week] = { totalStress: 0, totalFocus: 0, count: 0, students: new Set() };
    }
    weeklyData[week].totalStress += entry.level;
    weeklyData[week].totalFocus += entry.focus;
    weeklyData[week].count++;
    weeklyData[week].students.add(entry.userId);
  });

  return Object.keys(weeklyData).map(week => ({
    week,
    avgStress: (weeklyData[week].totalStress / weeklyData[week].count).toFixed(1),
    avgFocus: (weeklyData[week].totalFocus / weeklyData[week].count).toFixed(1),
    entries: weeklyData[week].count,
    uniqueStudents: weeklyData[week].students.size
  }));
}

async function getExerciseTrends(startDate) {
  const exercises = await prisma.exercise.findMany({
    where: {
      user: { role: 'STUDENT' },
      createdAt: { gte: startDate }
    },
    include: { user: true }
  });

  const weeklyData = {};
  exercises.forEach(exercise => {
    const week = getWeekKey(exercise.createdAt);
    if (!weeklyData[week]) {
      weeklyData[week] = { total: 0, completed: 0, students: new Set() };
    }
    weeklyData[week].total++;
    if (exercise.completed) weeklyData[week].completed++;
    weeklyData[week].students.add(exercise.userId);
  });

  return Object.keys(weeklyData).map(week => ({
    week,
    exercisesStarted: weeklyData[week].total,
    exercisesCompleted: weeklyData[week].completed,
    activeStudents: weeklyData[week].students.size
  }));
}

async function getAtRiskStudents() {
  const students = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    include: {
      tasks: true,
      stressLevels: true
    }
  });

  const atRisk = [];

  for (const student of students) {
    let riskScore = 0;
    const reasons = [];

    const overdueTasks = student.tasks.filter(task => 
      task.deadline && new Date(task.deadline) < new Date() && task.status !== 'COMPLETED'
    );
    if (overdueTasks.length > 0) {
      riskScore += overdueTasks.length * 2;
      reasons.push(`${overdueTasks.length} overdue tasks`);
    }

    const recentStress = student.stressLevels.slice(-7);
    if (recentStress.length > 0) {
      const avgStress = recentStress.reduce((sum, s) => sum + s.level, 0) / recentStress.length;
      if (avgStress > 7) {
        riskScore += 3;
        reasons.push('High average stress level');
      }
    }

    const completionRate = student.tasks.length > 0 ? 
      student.tasks.filter(t => t.status === 'COMPLETED').length / student.tasks.length : 0;
    if (completionRate < 0.3 && student.tasks.length > 5) {
      riskScore += 2;
      reasons.push('Low task completion rate');
    }

    if (riskScore >= 5) {
      atRisk.push({
        student: {
          id: student.id,
          name: student.name,
          email: student.email
        },
        riskScore,
        reasons
      });
    }
  }

  return atRisk.sort((a, b) => b.riskScore - a.riskScore).slice(0, 10);
}

function getWeekKey(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const week = Math.floor((d - new Date(year, 0, 1)) / (7 * 24 * 60 * 60 * 1000));
  return `${year}-W${week}`;
}

module.exports = router;
