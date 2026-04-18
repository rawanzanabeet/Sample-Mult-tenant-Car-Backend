const { ROLES, PERMISSIONS, ROLE_HIERARCHY } = require('../middleware/roleAuth');

const getAllRoles = async (req, res, next) => {
  try {
    const roles = Object.values(ROLES).map(role => ({
      role,
      level: ROLE_HIERARCHY[role],
      permissions: PERMISSIONS[role]
    }));

    res.status(200).json({
      success: true,
      data: roles
    });
  } catch (error) {
    next(error);
  }
};

const getRolePermissions = async (req, res, next) => {
  try {
    const { role } = req.params;

    if (!Object.values(ROLES).includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Valid roles are: ${Object.values(ROLES).join(', ')}`
      });
    }

    res.status(200).json({
      success: true,
      data: {
        role,
        level: ROLE_HIERARCHY[role],
        permissions: PERMISSIONS[role]
      }
    });
  } catch (error) {
    next(error);
  }
};

const getCurrentUserPermissions = async (req, res, next) => {
  try {
    const userRole = req.user.role;

    res.status(200).json({
      success: true,
      data: {
        role: userRole,
        level: ROLE_HIERARCHY[userRole],
        permissions: PERMISSIONS[userRole]
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllRoles,
  getRolePermissions,
  getCurrentUserPermissions
};
