const { Branch, User, Tenant } = require('../models');
const { ROLES } = require('../middleware/roleAuth');
const { logCreate, logUpdate, logDelete } = require('../utils/activityLogger');
const { sendTargetedNotification } = require('../utils/notificationService');

// Get all branches for the tenant
const getAllBranches = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    const branches = await Branch.findAll({
      where: { tenant_id: tenantId },
      include: [
        {
          model: User,
          as: 'branchManager',
          attributes: ['id', 'email', 'first_name', 'last_name', 'phone', 'role']
        }
      ],
      order: [['is_main_branch', 'DESC'], ['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      count: branches.length,
      data: branches
    });
  } catch (error) {
    next(error);
  }
};

// Get single branch by ID
const getBranchById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const branch = await Branch.findOne({
      where: {
        id,
        tenant_id: tenantId
      },
      include: [
        {
          model: User,
          as: 'branchManager',
          attributes: ['id', 'email', 'first_name', 'last_name', 'phone', 'role']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'company_name']
        }
      ]
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: branch
    });
  } catch (error) {
    next(error);
  }
};

// Create new branch
const createBranch = async (req, res, next) => {
  try {
    const {
      name,
      code,
      address,
      city,
      state,
      country,
      postalCode,
      phone,
      email,
      openingHours,
      branchManagerId,
      isMainBranch,
      latitude,
      longitude,
      description
    } = req.body;
    const tenantId = req.tenantId;

    if (!name || !address) {
      return res.status(400).json({
        success: false,
        message: 'Branch name and address are required.'
      });
    }

    // Validate branch manager if provided
    if (branchManagerId) {
      const manager = await User.findOne({
        where: {
          id: branchManagerId,
          tenant_id: tenantId
        }
      });

      if (!manager) {
        return res.status(400).json({
          success: false,
          message: 'Branch manager not found in this tenant.'
        });
      }

      if (manager.role !== ROLES.BRANCH_MANAGER && manager.role !== ROLES.ADMIN && manager.role !== ROLES.OWNER) {
        return res.status(400).json({
          success: false,
          message: 'Selected user must have branch_manager, admin, or owner role.'
        });
      }
    }

    // Check if code is unique
    if (code) {
      const existingBranch = await Branch.findOne({ where: { code } });
      if (existingBranch) {
        return res.status(400).json({
          success: false,
          message: 'Branch code already exists.'
        });
      }
    }

    const branch = await Branch.create({
      tenant_id: tenantId,
      branch_manager_id: branchManagerId || null,
      name,
      code: code || null,
      address,
      city: city || null,
      state: state || null,
      country: country || null,
      postal_code: postalCode || null,
      phone: phone || null,
      email: email || null,
      opening_hours: openingHours || undefined,
      is_main_branch: isMainBranch || false,
      latitude: latitude || null,
      longitude: longitude || null,
      description: description || null,
      status: 'active'
    });

    const newBranch = await Branch.findByPk(branch.id, {
      include: [
        {
          model: User,
          as: 'branchManager',
          attributes: ['id', 'email', 'first_name', 'last_name', 'phone', 'role']
        }
      ]
    });

    // Log activity
    await logCreate(req, 'Branch', newBranch.toJSON());

    // Notify owner (and assigned branch manager if any)
    sendTargetedNotification(tenantId, {
      type: 'BRANCH_CREATED',
      title: 'New Branch',
      message: `New branch "${name}" has been created.`,
      data: { branchId: newBranch.id, branchName: name }
    }, { branchIds: newBranch.id, excludeUserId: req.user.id });

    res.status(201).json({
      success: true,
      message: 'Branch created successfully.',
      data: newBranch
    });
  } catch (error) {
    next(error);
  }
};

// Update branch
const updateBranch = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      name,
      code,
      address,
      city,
      state,
      country,
      postalCode,
      phone,
      email,
      openingHours,
      branchManagerId,
      isMainBranch,
      status,
      latitude,
      longitude,
      description
    } = req.body;
    const tenantId = req.tenantId;

    const branch = await Branch.findOne({
      where: {
        id,
        tenant_id: tenantId
      }
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found.'
      });
    }

    // Validate branch manager if provided
    if (branchManagerId !== undefined) {
      if (branchManagerId !== null) {
        const manager = await User.findOne({
          where: {
            id: branchManagerId,
            tenant_id: tenantId
          }
        });

        if (!manager) {
          return res.status(400).json({
            success: false,
            message: 'Branch manager not found in this tenant.'
          });
        }

        if (manager.role !== ROLES.BRANCH_MANAGER && manager.role !== ROLES.ADMIN && manager.role !== ROLES.OWNER) {
          return res.status(400).json({
            success: false,
            message: 'Selected user must have branch_manager, admin, or owner role.'
          });
        }
      }
    }

    // Check if code is unique (if being changed)
    if (code && code !== branch.code) {
      const existingBranch = await Branch.findOne({ where: { code } });
      if (existingBranch) {
        return res.status(400).json({
          success: false,
          message: 'Branch code already exists.'
        });
      }
    }

    // Store original data for activity log
    const beforeData = branch.toJSON();

    const updateData = {};
    if (name) updateData.name = name;
    if (code !== undefined) updateData.code = code;
    if (address) updateData.address = address;
    if (city !== undefined) updateData.city = city;
    if (state !== undefined) updateData.state = state;
    if (country !== undefined) updateData.country = country;
    if (postalCode !== undefined) updateData.postal_code = postalCode;
    if (phone !== undefined) updateData.phone = phone;
    if (email !== undefined) updateData.email = email;
    if (openingHours !== undefined) updateData.opening_hours = openingHours;
    if (branchManagerId !== undefined) updateData.branch_manager_id = branchManagerId;
    if (isMainBranch !== undefined) updateData.is_main_branch = isMainBranch;
    if (status) updateData.status = status;
    if (latitude !== undefined) updateData.latitude = latitude;
    if (longitude !== undefined) updateData.longitude = longitude;
    if (description !== undefined) updateData.description = description;

    await branch.update(updateData);

    const updatedBranch = await Branch.findByPk(id, {
      include: [
        {
          model: User,
          as: 'branchManager',
          attributes: ['id', 'email', 'first_name', 'last_name', 'phone', 'role']
        }
      ]
    });

    // Log activity
    await logUpdate(req, 'Branch', beforeData, updatedBranch.toJSON());

    // Notify owner and branch manager(s) — include both old and new manager
    const branchIdsToNotify = [id];
    sendTargetedNotification(tenantId, {
      type: 'BRANCH_UPDATED',
      title: 'Branch Updated',
      message: `Branch "${updatedBranch.name}" has been updated.`,
      data: { branchId: updatedBranch.id, branchName: updatedBranch.name }
    }, { branchIds: branchIdsToNotify, excludeUserId: req.user.id });

    res.status(200).json({
      success: true,
      message: 'Branch updated successfully.',
      data: updatedBranch
    });
  } catch (error) {
    next(error);
  }
};

// Delete branch
const deleteBranch = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const branch = await Branch.findOne({
      where: {
        id,
        tenant_id: tenantId
      }
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found.'
      });
    }

    if (branch.is_main_branch) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete the main branch.'
      });
    }

    // Store branch data before deletion for activity log
    const branchData = branch.toJSON();

    await branch.destroy();

    // Log activity
    await logDelete(req, 'Branch', branchData);

    // Notify owner and branch manager
    sendTargetedNotification(tenantId, {
      type: 'BRANCH_DELETED',
      title: 'Branch Deleted',
      message: `Branch "${branchData.name}" has been deleted.`,
      data: { branchId: branchData.id, branchName: branchData.name }
    }, { excludeUserId: req.user.id });
    // Note: branch is already destroyed, so we notify owners only
    // If there was a branch manager, send them a direct notification
    if (branchData.branch_manager_id && branchData.branch_manager_id !== req.user.id) {
      const { sendNotification } = require('../utils/notificationService');
      sendNotification(branchData.branch_manager_id, {
        type: 'BRANCH_DELETED',
        title: 'Branch Deleted',
        message: `Branch "${branchData.name}" that you managed has been deleted.`,
        data: { branchId: branchData.id, branchName: branchData.name }
      });
    }

    res.status(200).json({
      success: true,
      message: 'Branch deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// Get branches by status
const getBranchesByStatus = async (req, res, next) => {
  try {
    const { status } = req.params;
    const tenantId = req.tenantId;

    const validStatuses = ['active', 'inactive', 'temporarily_closed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Valid values are: ${validStatuses.join(', ')}`
      });
    }

    const branches = await Branch.findAll({
      where: {
        tenant_id: tenantId,
        status
      },
      include: [
        {
          model: User,
          as: 'branchManager',
          attributes: ['id', 'email', 'first_name', 'last_name', 'phone', 'role']
        }
      ],
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      count: branches.length,
      data: branches
    });
  } catch (error) {
    next(error);
  }
};

// Get main branch
const getMainBranch = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    const branch = await Branch.findOne({
      where: {
        tenant_id: tenantId,
        is_main_branch: true
      },
      include: [
        {
          model: User,
          as: 'branchManager',
          attributes: ['id', 'email', 'first_name', 'last_name', 'phone', 'role']
        }
      ]
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'No main branch found.'
      });
    }

    res.status(200).json({
      success: true,
      data: branch
    });
  } catch (error) {
    next(error);
  }
};

// Get the branch managed by the current user
const getMyBranch = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const userId = req.user.id;

    const branch = await Branch.findOne({
      where: {
        tenant_id: tenantId,
        branch_manager_id: userId
      },
      include: [
        {
          model: User,
          as: 'branchManager',
          attributes: ['id', 'email', 'first_name', 'last_name', 'phone', 'role']
        }
      ]
    });

    res.status(200).json({
      success: true,
      data: branch || null
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllBranches,
  getBranchById,
  createBranch,
  updateBranch,
  deleteBranch,
  getBranchesByStatus,
  getMainBranch,
  getMyBranch
};
