const { User, Tenant } = require('../models');
const { Op } = require('sequelize');

/**
 * List users for a tenant (Admin only)
 * GET /api/admin/tenants/:tenantId/users
 */
const getAllUsers = async (req, res, next) => {
  try {
    const { tenantId } = req.params;
    const { page = 1, limit = 20, status, role, search } = req.query;
    const offset = (page - 1) * limit;

    const tenant = await Tenant.findByPk(tenantId);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Tenant not found.' });
    }

    const whereClause = { tenant_id: tenantId };
    if (status) whereClause.status = status;
    if (role) whereClause.role = role;
    if (search) {
      whereClause[Op.or] = [
        { first_name: { [Op.like]: `%${search}%` } },
        { last_name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } }
      ];
    }

    const { count, rows: users } = await User.findAndCountAll({
      where: whereClause,
      attributes: { exclude: ['password'] },
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        users,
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
 * Get a single user (Admin only)
 * GET /api/admin/tenants/:tenantId/users/:userId
 */
const getUser = async (req, res, next) => {
  try {
    const { tenantId, userId } = req.params;

    const user = await User.findOne({
      where: { id: userId, tenant_id: tenantId },
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a user for a tenant (Admin only)
 * POST /api/admin/tenants/:tenantId/users
 */
const createUser = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    const tenant = await Tenant.findByPk(tenantId);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Tenant not found.' });
    }

    const { first_name, last_name, email, password, phone, role } = req.body;

    if (!first_name || !last_name || !email || !password) {
      return res.status(400).json({ success: false, message: 'first_name, last_name, email, and password are required.' });
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists.' });
    }

    const user = await User.create({
      tenant_id: tenantId,
      first_name, last_name, email, password, phone,
      role: role || 'operations_staff',
      type: 'BUSINESS',
      status: 'active'
    });

    const userData = user.toJSON();
    delete userData.password;

    res.status(201).json({
      success: true,
      message: 'User created successfully.',
      data: userData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a user (Admin only)
 * PUT /api/admin/tenants/:tenantId/users/:userId
 */
const updateUser = async (req, res, next) => {
  try {
    const { tenantId, userId } = req.params;

    const user = await User.findOne({ where: { id: userId, tenant_id: tenantId } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const allowedFields = ['first_name', 'last_name', 'phone', 'role', 'status'];
    const updateData = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields provided for update.' });
    }

    await user.update(updateData);

    const userData = user.toJSON();
    delete userData.password;

    res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      data: userData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Soft-delete a user (Admin only)
 * DELETE /api/admin/tenants/:tenantId/users/:userId
 */
const deleteUser = async (req, res, next) => {
  try {
    const { tenantId, userId } = req.params;

    const user = await User.findOne({ where: { id: userId, tenant_id: tenantId } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    await user.update({ status: 'inactive' });

    res.status(200).json({
      success: true,
      message: 'User deactivated successfully.',
      data: { id: user.id, email: user.email, status: user.status }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllUsers,
  getUser,
  createUser,
  updateUser,
  deleteUser
};
