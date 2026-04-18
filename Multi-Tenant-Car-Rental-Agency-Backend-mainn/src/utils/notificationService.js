const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { User, Branch } = require('../models');
const { Op } = require('sequelize');

let io = null;

/**
 * Initialize Socket.IO and attach it to the HTTP server.
 * Called once from server.js after http.createServer().
 *
 * @param {http.Server} httpServer - The Node HTTP server instance
 */
const initSocketIO = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  // JWT Authentication Middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token ||
                    socket.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const user = await User.findByPk(decoded.userId, {
        attributes: ['id', 'tenant_id', 'role', 'status', 'first_name', 'last_name']
      });

      if (!user || user.status !== 'active') {
        return next(new Error('User not found or inactive'));
      }

      socket.userId = user.id;
      socket.tenantId = user.tenant_id;
      socket.userRole = user.role;

      next();
    } catch (err) {
      return next(new Error('Invalid or expired token'));
    }
  });

  // Connection Handler
  io.on('connection', (socket) => {
    console.log(`Socket connected: userId=${socket.userId}, tenantId=${socket.tenantId}`);

    // Join user-specific room
    socket.join(`user:${socket.userId}`);

    // Join tenant-scoped room (if business user)
    if (socket.tenantId) {
      socket.join(`tenant:${socket.tenantId}`);
    }

    socket.on('disconnect', (reason) => {
      console.log(`Socket disconnected: userId=${socket.userId}, reason=${reason}`);
    });
  });

  console.log('Socket.IO initialized');
  return io;
};

/**
 * Get the Socket.IO instance.
 */
const getIO = () => {
  if (!io) {
    console.warn('Socket.IO not initialized yet');
  }
  return io;
};

/**
 * Send a notification to a specific user.
 *
 * @param {number} userId - Target user ID
 * @param {object} notification - { type, title, message, data }
 */
const sendNotification = (userId, notification) => {
  if (!io) return;

  const payload = {
    ...notification,
    timestamp: new Date().toISOString()
  };

  io.to(`user:${userId}`).emit('notification', payload);

  // Send email notification (fire-and-forget)
  (async () => {
    try {
      const { sendNotificationEmail } = require('./emailService');
      const user = await User.findByPk(userId, {
        attributes: ['id', 'email', 'first_name', 'last_name']
      });
      if (user && user.email) {
        await sendNotificationEmail(user.email, {
          ...notification,
          recipientName: `${user.first_name} ${user.last_name}`,
          timestamp: payload.timestamp
        });
      }
    } catch (err) {
      console.error('Failed to send notification email:', err.message);
    }
  })();
};

/**
 * Send a notification to all connected staff of a tenant.
 *
 * @param {string} tenantId - Target tenant UUID
 * @param {object} notification - { type, title, message, data }
 */
const sendTenantNotification = (tenantId, notification) => {
  if (!io) return;

  const payload = {
    ...notification,
    timestamp: new Date().toISOString()
  };

  io.to(`tenant:${tenantId}`).emit('notification', payload);

  // Send email notifications to all active tenant users (fire-and-forget)
  (async () => {
    try {
      const { sendNotificationEmail } = require('./emailService');
      const users = await User.findAll({
        where: { tenant_id: tenantId, status: 'active' },
        attributes: ['id', 'email', 'first_name', 'last_name']
      });
      for (const user of users) {
        if (user.email) {
          sendNotificationEmail(user.email, {
            ...notification,
            recipientName: `${user.first_name} ${user.last_name}`,
            timestamp: payload.timestamp
          }).catch(err => console.error(`Failed to send notification email to ${user.email}:`, err.message));
        }
      }
    } catch (err) {
      console.error('Failed to send tenant notification emails:', err.message);
    }
  })();
};

/**
 * Send a notification to the tenant owner(s) and optionally branch manager(s).
 * Each recipient gets their own user-scoped notification (not broadcast).
 *
 * @param {string} tenantId - Target tenant UUID
 * @param {object} notification - { type, title, message, data }
 * @param {object} options
 * @param {number|number[]} [options.branchIds] - Branch ID(s) whose managers should be notified
 * @param {number} [options.excludeUserId] - User ID to exclude (the actor)
 */
const sendTargetedNotification = async (tenantId, notification, options = {}) => {
  if (!io) return;

  const { branchIds, excludeUserId } = options;

  const owners = await User.findAll({
    where: {
      tenant_id: tenantId,
      role: { [Op.in]: ['owner', 'admin'] },
      status: 'active'
    },
    attributes: ['id']
  });

  const recipientIds = new Set(owners.map(u => u.id));

  if (branchIds) {
    const ids = Array.isArray(branchIds) ? branchIds : [branchIds];
    const branches = await Branch.findAll({
      where: { id: { [Op.in]: ids }, tenant_id: tenantId },
      attributes: ['branch_manager_id']
    });
    for (const b of branches) {
      if (b.branch_manager_id) recipientIds.add(b.branch_manager_id);
    }
  }

  if (excludeUserId) recipientIds.delete(excludeUserId);

  for (const userId of recipientIds) {
    sendNotification(userId, notification);
  }
};

module.exports = {
  initSocketIO,
  getIO,
  sendNotification,
  sendTenantNotification,
  sendTargetedNotification
};
