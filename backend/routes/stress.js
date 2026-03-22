const express = require('express');
const { PrismaClient } = require('@prisma/client');
const authenticateToken = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

router.post('/', authenticateToken, async (req, res) => {
  try {
    const { level, focus, notes } = req.body;
    const userId = req.user.userId;

    if (!level || !focus) {
      return res.status(400).json({ error: 'Stress level and focus level are required' });
    }

    if (level < 1 || level > 10 || focus < 1 || focus > 10) {
      return res.status(400).json({ error: 'Levels must be between 1 and 10' });
    }

    const stressLevel = await prisma.stressLevel.create({
      data: {
        level: parseInt(level),
        focus: parseInt(focus),
        notes,
        userId
      }
    });

    if (level > 7) {
      await prisma.notification.create({
        data: {
          title: 'High Stress Level Detected',
          message: 'Your stress level is quite high. Consider taking a break or doing a relaxation exercise.',
          type: 'STRESS_ALERT',
          userId
        }
      });
    }

    res.status(201).json(stressLevel);
  } catch (error) {
    console.error('Create stress level error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { days = 7 } = req.query;

    const stressLevels = await prisma.stressLevel.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: parseInt(days)
    });

    res.json(stressLevels);
  } catch (error) {
    console.error('Get stress levels error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { days = 30 } = req.query;

    const stressLevels = await prisma.stressLevel.findMany({
      where: {
        userId,
        createdAt: {
          gte: new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000)
        }
      }
    });

    if (stressLevels.length === 0) {
      return res.json({
        avgStress: 0,
        avgFocus: 0,
        totalEntries: 0,
        trend: 'stable'
      });
    }

    const avgStress = stressLevels.reduce((sum, entry) => sum + entry.level, 0) / stressLevels.length;
    const avgFocus = stressLevels.reduce((sum, entry) => sum + entry.focus, 0) / stressLevels.length;

    const midPoint = Math.floor(stressLevels.length / 2);
    const firstHalf = stressLevels.slice(midPoint);
    const secondHalf = stressLevels.slice(0, midPoint);

    const firstHalfAvg = firstHalf.reduce((sum, entry) => sum + entry.level, 0) / firstHalf.length;
    const secondHalfAvg = secondHalf.reduce((sum, entry) => sum + entry.level, 0) / secondHalf.length;

    let trend = 'stable';
    if (firstHalfAvg > secondHalfAvg + 1) trend = 'improving';
    else if (secondHalfAvg > firstHalfAvg + 1) trend = 'worsening';

    res.json({
      avgStress: avgStress.toFixed(1),
      avgFocus: avgFocus.toFixed(1),
      totalEntries: stressLevels.length,
      trend
    });
  } catch (error) {
    console.error('Get stress stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/recommendations', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    const latestEntry = await prisma.stressLevel.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });

    if (!latestEntry) {
      return res.json({
        recommendations: [
          'Start tracking your stress levels to get personalized recommendations',
          'Try to maintain a regular sleep schedule',
          'Take regular breaks during study sessions'
        ]
      });
    }

    const recommendations = [];

    if (latestEntry.level > 7) {
      recommendations.push('Your stress level is high - consider a breathing exercise');
      recommendations.push('Take a 15-minute break and go for a walk');
      recommendations.push('Try progressive muscle relaxation techniques');
    } else if (latestEntry.level > 5) {
      recommendations.push('Moderate stress detected - a short break might help');
      recommendations.push('Try some light stretching');
    }

    if (latestEntry.focus < 5) {
      recommendations.push('Low focus detected - try the Pomodoro technique');
      recommendations.push('Consider changing your study environment');
      recommendations.push('Make sure you\'re staying hydrated');
    }

    if (recommendations.length === 0) {
      recommendations.push('Great job maintaining balance! Keep up the good work');
      recommendations.push('Continue your current study routine');
    }

    res.json({ recommendations });
  } catch (error) {
    console.error('Get recommendations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
