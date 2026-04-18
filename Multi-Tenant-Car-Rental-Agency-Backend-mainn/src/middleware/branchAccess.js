const { Branch } = require('../models');
const { ROLES } = require('./roleAuth');

/**
 * Middleware to check if user can access a specific branch
 * Allows:
 * - admin and owner roles (full access to all branches in their tenant)
 * - branch_manager role (only for branches they manage)
 */
const checkBranchAccess = async (req, res, next) => {
  try {
    const branchId = req.params.branchId;
    const tenantId = req.tenantId;
    const user = req.user;

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: 'Branch ID is required.'
      });
    }

    // Find the branch and verify it belongs to the tenant
    const branch = await Branch.findOne({
      where: {
        id: branchId,
        tenant_id: tenantId
      }
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found or access denied.'
      });
    }

    // Attach branch to request for use in controllers
    req.branch = branch;

    // Admin and Owner have access to all branches in their tenant
    if (user.role === ROLES.ADMIN || user.role === ROLES.OWNER) {
      return next();
    }

    // Branch managers can only access their assigned branch
    if (user.role === ROLES.BRANCH_MANAGER) {
      if (branch.branch_manager_id === user.id) {
        return next();
      } else {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not the manager of this branch.',
          assignedBranchManagerId: branch.branch_manager_id,
          yourUserId: user.id
        });
      }
    }

    // All other roles cannot manage branches
    return res.status(403).json({
      success: false,
      message: 'Access denied. Insufficient permissions to manage this branch.'
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error during branch access check.',
      error: error.message
    });
  }
};

/**
 * Middleware for operations that require branch management permissions
 * (Create, Update, Delete operations)
 */
const checkBranchManagementAccess = async (req, res, next) => {
  try {
    const user = req.user;

    // Only admin, owner, and branch_manager can create/update/delete
    if (user.role === ROLES.ADMIN ||
        user.role === ROLES.OWNER ||
        user.role === ROLES.BRANCH_MANAGER) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: 'Access denied. Only admin, owner, or branch managers can perform this action.',
      yourRole: user.role
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error during branch management access check.',
      error: error.message
    });
  }
};

module.exports = {
  checkBranchAccess,
  checkBranchManagementAccess
};
