const { Tenant, Branch, Car } = require('../models');
const { Op } = require('sequelize');

/**
 * List branches for a tenant (Admin only)
 * GET /api/admin/tenants/:tenantId/branches
 */
const getAllBranches = async (req, res, next) => {
  try {
    const { tenantId } = req.params;
    const { page = 1, limit = 20, status, search } = req.query;
    const offset = (page - 1) * limit;

    const tenant = await Tenant.findByPk(tenantId);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Tenant not found.' });
    }

    const whereClause = { tenant_id: tenantId };
    if (status) whereClause.status = status;
    if (search) {
      whereClause[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { code: { [Op.like]: `%${search}%` } },
        { city: { [Op.like]: `%${search}%` } }
      ];
    }

    const { count, rows: branches } = await Branch.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        branches,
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
 * Get a single branch (Admin only)
 * GET /api/admin/tenants/:tenantId/branches/:branchId
 */
const getBranch = async (req, res, next) => {
  try {
    const { tenantId, branchId } = req.params;

    const branch = await Branch.findOne({
      where: { id: branchId, tenant_id: tenantId },
      include: [{
        model: Car,
        as: 'cars',
        attributes: ['id', 'make', 'model', 'year', 'license_plate', 'status', 'category']
      }]
    });

    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    res.status(200).json({ success: true, data: branch });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a branch for a tenant (Admin only)
 * POST /api/admin/tenants/:tenantId/branches
 */
const createBranch = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    const tenant = await Tenant.findByPk(tenantId);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Tenant not found.' });
    }

    const {
      name, code, address, city, state, country, postal_code,
      phone, email, opening_hours, is_main_branch,
      latitude, longitude, description, branch_manager_id
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'name and code are required.' });
    }

    const existing = await Branch.findOne({ where: { code } });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A branch with this code already exists.' });
    }

    const branch = await Branch.create({
      tenant_id: tenantId,
      name, code, address, city, state, country, postal_code,
      phone, email, opening_hours, is_main_branch: is_main_branch || false,
      latitude, longitude, description, branch_manager_id,
      status: 'active'
    });

    res.status(201).json({
      success: true,
      message: 'Branch created successfully.',
      data: branch
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a branch (Admin only)
 * PUT /api/admin/tenants/:tenantId/branches/:branchId
 */
const updateBranch = async (req, res, next) => {
  try {
    const { tenantId, branchId } = req.params;

    const branch = await Branch.findOne({ where: { id: branchId, tenant_id: tenantId } });
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const allowedFields = [
      'name', 'address', 'city', 'state', 'country', 'postal_code',
      'phone', 'email', 'opening_hours', 'status', 'is_main_branch',
      'latitude', 'longitude', 'description', 'branch_manager_id'
    ];

    const updateData = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields provided for update.' });
    }

    await branch.update(updateData);

    res.status(200).json({
      success: true,
      message: 'Branch updated successfully.',
      data: branch
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Soft-delete a branch (Admin only)
 * DELETE /api/admin/tenants/:tenantId/branches/:branchId
 */
const deleteBranch = async (req, res, next) => {
  try {
    const { tenantId, branchId } = req.params;

    const branch = await Branch.findOne({ where: { id: branchId, tenant_id: tenantId } });
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    if (branch.is_main_branch) {
      return res.status(400).json({ success: false, message: 'Cannot delete the main branch.' });
    }

    await branch.update({ status: 'inactive' });

    res.status(200).json({
      success: true,
      message: 'Branch deactivated successfully.',
      data: { id: branch.id, name: branch.name, status: branch.status }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllBranches,
  getBranch,
  createBranch,
  updateBranch,
  deleteBranch
};
