const jwt = require('jsonwebtoken');
const { User, Tenant, sequelize } = require('../models');
const { ROLES } = require('../middleware/roleAuth');
const path = require('path');
const { logCreate, logUpdate, logDelete } = require('../utils/activityLogger');
const { sendStaffInvitationEmail } = require('../utils/emailService');
const { uploadToBlob, deleteBlob } = require('../utils/azureBlobService');
const { sendTargetedNotification, sendNotification } = require('../utils/notificationService');

const getAllUsers = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    const users = await User.findAll({
      where: { tenant_id: tenantId },
      include: [{
        model: Tenant,
        as: 'tenant',
        attributes: ['id', 'name', 'company_name']
      }],
      attributes: { exclude: ['password'] },
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const user = await User.findOne({
      where: {
        id,
        tenant_id: tenantId
      },
      include: [{
        model: Tenant,
        as: 'tenant',
        attributes: ['id', 'name', 'company_name']
      }],
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

const createUser = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { email, password, firstName, lastName, phone, role } = req.body;
    const tenantId = req.tenantId;

    if (role && role === ROLES.ADMIN) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot assign admin role to a new user.'
      });
    }

    if (!email || !password || !firstName || !lastName) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Email, password, first name, and last name are required.'
      });
    }

    const validRoles = Object.values(ROLES);
    if (role && !validRoles.includes(role)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Invalid role. Valid roles are: ${validRoles.join(', ')}`
      });
    }

    // Check tenant's remaining users quota
    const tenant = await Tenant.findByPk(tenantId, { transaction });
    if (tenant && tenant.remaining_users !== null) {
      if (tenant.remaining_users <= 0) {
        await transaction.rollback();
        return res.status(403).json({
          success: false,
          message: 'User limit reached. Please upgrade your subscription plan to add more users.',
          code: 'USER_LIMIT_REACHED'
        });
      }
    }

    const existingUser = await User.findOne({ where: { email }, transaction });
    if (existingUser) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists.'
      });
    }

    const user = await User.create({
      tenant_id: tenantId,
      email,
      password,
      first_name: firstName,
      last_name: lastName,
      phone: phone || null,
      role: role || ROLES.OPERATIONS_STAFF,
      status: 'active'
    }, { transaction });

    // Decrement remaining users quota
    if (tenant && tenant.remaining_users !== null) {
      await tenant.decrement('remaining_users', { by: 1, transaction });
    }

    await transaction.commit();

    const userResponse = user.toJSON();

    // Generate invitation token and send email
    const invitationToken = jwt.sign(
      { userId: user.id, tenantId, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    try {
      await sendStaffInvitationEmail(user.email, invitationToken);
    } catch (emailError) {
      console.error('Failed to send invitation email:', emailError);
    }

    // Log activity
    await logCreate(req, 'User', userResponse);

    // Notify owner about new staff member
    sendTargetedNotification(tenantId, {
      type: 'USER_CREATED',
      title: 'New Staff Member',
      message: `${firstName} ${lastName} (${role || ROLES.OPERATIONS_STAFF}) has been added.`,
      data: { userId: user.id, role: role || ROLES.OPERATIONS_STAFF }
    }, { excludeUserId: req.user.id });

    res.status(201).json({
      success: true,
      message: 'User created successfully.',
      data: userResponse
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, phone, role, status } = req.body;
    const tenantId = req.tenantId;

    const user = await User.findOne({
      where: {
        id,
        tenant_id: tenantId
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    const validRoles = Object.values(ROLES);
    if (role && !validRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Valid roles are: ${validRoles.join(', ')}`
      });
    }

    // Store original data for activity log
    const beforeData = user.toJSON();

    const updateData = {};
    if (firstName) updateData.first_name = firstName;
    if (lastName) updateData.last_name = lastName;
    if (phone !== undefined) updateData.phone = phone;
    if (role) updateData.role = role;
    if (status) updateData.status = status;

    await user.update(updateData);

    const updatedUser = await User.findByPk(id, {
      include: [{
        model: Tenant,
        as: 'tenant',
        attributes: ['id', 'name', 'company_name']
      }],
      attributes: { exclude: ['password'] }
    });

    // Log activity
    await logUpdate(req, 'User', beforeData, updatedUser.toJSON());

    // Notify owner about the change
    sendTargetedNotification(tenantId, {
      type: 'USER_UPDATED',
      title: 'Staff Member Updated',
      message: `${updatedUser.first_name} ${updatedUser.last_name}'s profile has been updated.`,
      data: {
        userId: updatedUser.id,
        ...(role && { newRole: role, oldRole: beforeData.role }),
        ...(status && { newStatus: status, oldStatus: beforeData.status })
      }
    }, { excludeUserId: req.user.id });

    // Also notify the affected user if their role or status changed
    if ((role || status) && parseInt(id) !== req.user.id) {
      const changes = [];
      if (role && role !== beforeData.role) changes.push(`role changed to ${role}`);
      if (status && status !== beforeData.status) changes.push(`status changed to ${status}`);
      if (changes.length > 0) {
        sendNotification(parseInt(id), {
          type: 'USER_UPDATED',
          title: 'Your Account Updated',
          message: `Your account has been updated: ${changes.join(', ')}.`,
          data: {
            ...(role && { newRole: role, oldRole: beforeData.role }),
            ...(status && { newStatus: status, oldStatus: beforeData.status })
          }
        });
      }
    }

    res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      data: updatedUser
    });
  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    if (parseInt(id) === req.user.id) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account.'
      });
    }

    const user = await User.findOne({
      where: {
        id,
        tenant_id: tenantId
      },
      transaction
    });

    if (!user) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    // Store user data before deletion for activity log
    const userData = user.toJSON();

    await user.destroy({ transaction });

    // Restore remaining users quota
    const tenant = await Tenant.findByPk(tenantId, { transaction });
    if (tenant && tenant.remaining_users !== null) {
      await tenant.increment('remaining_users', { by: 1, transaction });
    }

    await transaction.commit();

    // Log activity
    await logDelete(req, 'User', userData);

    // Notify owner about staff removal
    sendTargetedNotification(tenantId, {
      type: 'USER_DELETED',
      title: 'Staff Member Removed',
      message: `${userData.first_name} ${userData.last_name} (${userData.role}) has been removed.`,
      data: { userId: userData.id, role: userData.role }
    }, { excludeUserId: req.user.id });

    res.status(200).json({
      success: true,
      message: 'User deleted successfully.'
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

const getUsersByRole = async (req, res, next) => {
  try {
    const { role } = req.params;
    const tenantId = req.tenantId;

    const validRoles = Object.values(ROLES);
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Valid roles are: ${validRoles.join(', ')}`
      });
    }

    const users = await User.findAll({
      where: {
        tenant_id: tenantId,
        role
      },
      include: [{
        model: Tenant,
        as: 'tenant',
        attributes: ['id', 'name', 'company_name']
      }],
      attributes: { exclude: ['password'] },
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Upload driving license for a user
 * PUT /api/users/:id/driving-license
 * Body: multipart/form-data with 'file' field
 */
const uploadDrivingLicense = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const user = await User.findOne({
      where: { id, tenant_id: tenantId }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || 'driving-licenses';
    const ext = path.extname(req.file.originalname).toLowerCase();
    const blobName = `${tenantId}/${user.id}-${Date.now()}${ext}`;

    // Delete old blob if user already has a driving license uploaded
    if (user.driving_license_url) {
      try {
        const oldUrl = new URL(user.driving_license_url);
        // Extract blob name from URL path (remove leading slash and container name)
        const oldBlobName = oldUrl.pathname.split('/').slice(2).join('/');
        await deleteBlob(containerName, oldBlobName);
      } catch (deleteError) {
        console.error('Failed to delete old driving license blob:', deleteError);
      }
    }

    // Upload to Azure Blob Storage
    const blobUrl = await uploadToBlob(
      containerName,
      blobName,
      req.file.buffer,
      req.file.mimetype
    );

    // Store before data for activity log
    const beforeData = user.toJSON();

    await user.update({ driving_license_url: blobUrl });

    // Log activity
    await logUpdate(req, 'User', beforeData, user.toJSON());

    res.status(200).json({
      success: true,
      message: 'Driving license uploaded successfully.',
      data: {
        driving_license_url: blobUrl
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getUsersByRole,
  uploadDrivingLicense
};
