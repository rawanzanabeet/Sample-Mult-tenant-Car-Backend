const { ActivityLog, User, sequelize } = require('../models');
const { Op } = require('sequelize');

/**
 * Get activity logs for the tenant (owner only)
 */
const getActivityLogs = async (req, res, next) => {
  try {
    const tenantId = req.user.tenant_id;
    const {
      page = 1,
      limit = 50,
      action,
      entityType,
      userId,
      startDate,
      endDate
    } = req.query;

    // Build where clause
    const whereClause = {
      tenant_id: tenantId
    };

    // Filter by action type
    if (action && ['CREATE', 'UPDATE', 'DELETE'].includes(action.toUpperCase())) {
      whereClause.action = action.toUpperCase();
    }

    // Filter by entity type
    if (entityType) {
      whereClause.entity_type = entityType;
    }

    // Filter by user
    if (userId) {
      whereClause.user_id = userId;
    }

    // Filter by date range
    if (startDate || endDate) {
      whereClause.created_at = {};
      if (startDate) {
        whereClause.created_at[Op.gte] = new Date(startDate);
      }
      if (endDate) {
        const endDateTime = new Date(endDate);
        endDateTime.setHours(23, 59, 59, 999);
        whereClause.created_at[Op.lte] = endDateTime;
      }
    }

    const offset = (page - 1) * limit;

    // Fetch activity logs
    const { count, rows: logs } = await ActivityLog.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'first_name', 'last_name', 'email', 'role']
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        logs,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get activity log statistics
 */
const getActivityStats = async (req, res, next) => {
  try {
    const tenantId = req.user.tenant_id;
    const { days = 30 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    // Get total counts by action
    const actionCounts = await ActivityLog.findAll({
      attributes: [
        'action',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      where: {
        tenant_id: tenantId,
        created_at: {
          [Op.gte]: startDate
        }
      },
      group: ['action'],
      raw: true
    });

    // Get counts by entity type
    const entityCounts = await ActivityLog.findAll({
      attributes: [
        'entity_type',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      where: {
        tenant_id: tenantId,
        created_at: {
          [Op.gte]: startDate
        }
      },
      group: ['entity_type'],
      order: [[sequelize.literal('count'), 'DESC']],
      limit: 10,
      raw: true
    });

    // Get most active users
    const activeUsers = await ActivityLog.findAll({
      attributes: [
        'user_id',
        [sequelize.fn('COUNT', sequelize.col('ActivityLog.id')), 'count']
      ],
      where: {
        tenant_id: tenantId,
        created_at: {
          [Op.gte]: startDate
        },
        user_id: {
          [Op.not]: null
        }
      },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'first_name', 'last_name', 'email', 'role']
        }
      ],
      group: ['user_id', 'user.id'],
      order: [[sequelize.literal('count'), 'DESC']],
      limit: 5,
      raw: false
    });

    res.status(200).json({
      success: true,
      data: {
        period: {
          days: parseInt(days),
          startDate,
          endDate: new Date()
        },
        actionCounts,
        entityCounts,
        activeUsers
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getActivityLogs,
  getActivityStats
};
