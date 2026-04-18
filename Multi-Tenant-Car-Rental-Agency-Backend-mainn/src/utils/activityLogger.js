const { ActivityLog } = require('../models');

/**
 * Log activity for CREATE, UPDATE, DELETE operations
 * @param {Object} params - Logging parameters
 * @param {string} params.tenantId - Tenant ID
 * @param {number} params.userId - User ID who performed the action
 * @param {string} params.action - Action type: CREATE, UPDATE, DELETE
 * @param {string} params.entityType - Type of entity (Branch, Car, Booking, User, etc.)
 * @param {number} params.entityId - ID of the affected entity
 * @param {string} params.entityName - Name or identifier of the entity
 * @param {Object} params.changes - Changes object (for UPDATE: {before: {...}, after: {...}})
 * @param {string} params.ipAddress - IP address of the user
 * @param {string} params.userAgent - User agent string
 */
const logActivity = async ({
  tenantId,
  userId,
  action,
  entityType,
  entityId,
  entityName,
  changes = null,
  ipAddress = null,
  userAgent = null
}) => {
  try {
    await ActivityLog.create({
      tenant_id: tenantId,
      user_id: userId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      entity_name: entityName,
      changes,
      ip_address: ipAddress,
      user_agent: userAgent
    });
  } catch (error) {
    // Log the error but don't fail the main operation
    console.error('Failed to log activity:', error);
  }
};

/**
 * Helper to get IP address from request
 */
const getIpAddress = (req) => {
  return req.ip ||
         req.headers['x-forwarded-for']?.split(',')[0] ||
         req.connection?.remoteAddress ||
         null;
};

/**
 * Helper to get User Agent from request
 */
const getUserAgent = (req) => {
  return req.headers['user-agent'] || null;
};

/**
 * Helper to extract entity name based on entity type and data
 */
const getEntityName = (entityType, data) => {
  switch (entityType) {
    case 'Branch':
      return data.name || `Branch #${data.id}`;
    case 'Car':
      return `${data.make} ${data.model} ${data.year}` || `Car #${data.id}`;
    case 'Booking':
      return `Booking #${data.id}`;
    case 'User':
      return `${data.first_name} ${data.last_name}` || data.email || `User #${data.id}`;
    case 'Tenant':
      return data.name || data.company_name || `Tenant #${data.id}`;
    default:
      return `${entityType} #${data.id}`;
  }
};

/**
 * Log CREATE operation
 */
const logCreate = async (req, entityType, entityData) => {
  const tenantId = req.user?.tenant_id || req.tenantId;
  const userId = req.user?.id;

  if (!tenantId) return; // Skip if no tenant context

  await logActivity({
    tenantId,
    userId,
    action: 'CREATE',
    entityType,
    entityId: entityData.id,
    entityName: getEntityName(entityType, entityData),
    changes: { created: entityData },
    ipAddress: getIpAddress(req),
    userAgent: getUserAgent(req)
  });
};

/**
 * Log UPDATE operation
 */
const logUpdate = async (req, entityType, beforeData, afterData) => {
  const tenantId = req.user?.tenant_id || req.tenantId;
  const userId = req.user?.id;

  if (!tenantId) return; // Skip if no tenant context

  // Extract only changed fields
  const changes = {
    before: {},
    after: {}
  };

  Object.keys(afterData).forEach(key => {
    if (beforeData[key] !== afterData[key] && key !== 'updated_at' && key !== 'updatedAt') {
      changes.before[key] = beforeData[key];
      changes.after[key] = afterData[key];
    }
  });

  // Only log if there are actual changes
  if (Object.keys(changes.before).length > 0) {
    await logActivity({
      tenantId,
      userId,
      action: 'UPDATE',
      entityType,
      entityId: afterData.id,
      entityName: getEntityName(entityType, afterData),
      changes,
      ipAddress: getIpAddress(req),
      userAgent: getUserAgent(req)
    });
  }
};

/**
 * Log DELETE operation
 */
const logDelete = async (req, entityType, entityData) => {
  const tenantId = req.user?.tenant_id || req.tenantId;
  const userId = req.user?.id;

  if (!tenantId) return; // Skip if no tenant context

  await logActivity({
    tenantId,
    userId,
    action: 'DELETE',
    entityType,
    entityId: entityData.id,
    entityName: getEntityName(entityType, entityData),
    changes: { deleted: entityData },
    ipAddress: getIpAddress(req),
    userAgent: getUserAgent(req)
  });
};

module.exports = {
  logActivity,
  logCreate,
  logUpdate,
  logDelete,
  getEntityName
};
