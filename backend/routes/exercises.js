const express = require('express');
const { PrismaClient } = require('@prisma/client');
const authenticateToken = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

const exerciseTypes = [
  { type: 'Breathing Exercise', duration: 300, description: 'Deep breathing for relaxation' },
  { type: 'Stretching', duration: 180, description: 'Quick stretching routine' },
  { type: 'Meditation', duration: 600, description: 'Mindfulness meditation' },
  { type: 'Eye Rest', duration: 60, description: 'Rest your eyes from screen time' },
  { type: 'Quick Walk', duration: 300, description: 'Short walk to refresh' }
];

router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const exercises = await prisma.exercise.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    res.json(exercises);
  } catch (error) {
    console.error('Get exercises error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/start', authenticateToken, async (req, res) => {
  try {
    const { type, duration } = req.body;
    const userId = req.user.userId;

    if (!type || !duration) {
      return res.status(400).json({ error: 'Exercise type and duration are required' });
    }

    const exercise = await prisma.exercise.create({
      data: {
        type,
        duration: parseInt(duration),
        userId
      }
    });

    res.status(201).json(exercise);
  } catch (error) {
    console.error('Start exercise error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id/complete', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const exercise = await prisma.exercise.findFirst({
      where: { id: parseInt(id), userId }
    });

    if (!exercise) {
      return res.status(404).json({ error: 'Exercise not found' });
    }

    const updatedExercise = await prisma.exercise.update({
      where: { id: parseInt(id) },
      data: { completed: true }
    });

    await prisma.notification.create({
      data: {
        title: 'Exercise Completed!',
        message: `Great job! You completed your ${exercise.type} exercise.`,
        type: 'EXERCISE_REMINDER',
        userId
      }
    });

    res.json(updatedExercise);
  } catch (error) {
    console.error('Complete exercise error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/types', authenticateToken, (req, res) => {
  res.json(exerciseTypes);
});

router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    const totalExercises = await prisma.exercise.count({
      where: { userId }
    });

    const completedExercises = await prisma.exercise.count({
      where: { userId, completed: true }
    });

    const totalTime = await prisma.exercise.aggregate({
      where: { userId, completed: true },
      _sum: { duration: true }
    });

    res.json({
      total: totalExercises,
      completed: completedExercises,
      completionRate: totalExercises > 0 ? (completedExercises / totalExercises * 100).toFixed(1) : 0,
      totalMinutes: Math.floor((totalTime._sum.duration || 0) / 60)
    });
  } catch (error) {
    console.error('Exercise stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
