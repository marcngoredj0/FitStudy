const express = require('express');
const { PrismaClient } = require('@prisma/client');
const authenticateToken = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { unread = false, type } = req.query;

    const where = { userId };
    if (unread === 'true') where.read = false;
    if (type) where.type = type;

    const notifications = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    res.json(notifications);
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id/read', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const notification = await prisma.notification.findFirst({
      where: { id: parseInt(id), userId }
    });

    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    const updatedNotification = await prisma.notification.update({
      where: { id: parseInt(id) },
      data: { read: true }
    });

    res.json(updatedNotification);
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/read-all', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true }
    });

    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const notification = await prisma.notification.findFirst({
      where: { id: parseInt(id), userId }
    });

    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    await prisma.notification.delete({
      where: { id: parseInt(id) }
    });

    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/count', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    const [total, unread] = await Promise.all([
      prisma.notification.count({ where: { userId } }),
      prisma.notification.count({ where: { userId, read: false } })
    ]);

    res.json({ total, unread });
  } catch (error) {
    console.error('Get notification count error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const checkDeadlines = async () => {
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);

    const upcomingTasks = await prisma.task.findMany({
      where: {
        deadline: {
          gte: tomorrow,
          lte: nextWeek
        },
        status: {
          not: 'COMPLETED'
        }
      },
      include: { user: true }
    });

    for (const task of upcomingTasks) {
      const existingNotification = await prisma.notification.findFirst({
        where: {
          userId: task.userId,
          title: 'Upcoming Deadline',
          message: { contains: task.title }
        }
      });

      if (!existingNotification) {
        await prisma.notification.create({
          data: {
            title: 'Upcoming Deadline',
            message: `Task "${task.title}" is due on ${task.deadline.toLocaleDateString()}`,
            type: 'DEADLINE',
            userId: task.userId
          }
        });
      }
    }

    const overdueTasks = await prisma.task.findMany({
      where: {
        deadline: {
          lt: new Date()
        },
        status: {
          not: 'COMPLETED'
        }
      },
      include: { user: true }
    });

    for (const task of overdueTasks) {
      const existingNotification = await prisma.notification.findFirst({
        where: {
          userId: task.userId,
          title: 'Task Overdue',
          message: { contains: task.title }
        }
      });

      if (!existingNotification) {
        await prisma.notification.create({
          data: {
            title: 'Task Overdue',
            message: `Task "${task.title}" was due on ${task.deadline.toLocaleDateString()}`,
            type: 'DEADLINE',
            userId: task.userId
          }
        });
      }
    }
  } catch (error) {
    console.error('Deadline check error:', error);
  }
};

setInterval(checkDeadlines, 60 * 60 * 1000);

module.exports = router;
