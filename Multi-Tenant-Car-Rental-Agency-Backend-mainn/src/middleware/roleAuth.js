const ROLES = {
  ADMIN: 'admin',
  OWNER: 'owner',
  BRANCH_MANAGER: 'branch_manager',
  OPERATIONS_STAFF: 'operations_staff',
  FINANCE_ACCOUNTANT: 'finance_accountant',
  CUSTOMER_SUPPORT: 'customer_support',
  READ_ONLY_AUDITOR: 'read_only_auditor',
  USER: 'user'
};

const ROLE_HIERARCHY = {
  admin: 6,
  owner: 5,
  branch_manager: 4,
  finance_accountant: 3,
  operations_staff: 2,
  customer_support: 1,
  read_only_auditor: 0
};

const PERMISSIONS = {
  admin: {
    canCreate: true,
    canRead: true,
    canUpdate: true,
    canDelete: true,
    canManageUsers: true,
    canManageRoles: true,
    canViewReports: true,
    canManageFinance: true,
    canManageBranches: true
  },
  owner: {
    canCreate: true,
    canRead: true,
    canUpdate: true,
    canDelete: true,
    canManageUsers: true,
    canManageRoles: true,
    canViewReports: true,
    canManageFinance: true,
    canManageBranches: true
  },
  branch_manager: {
    canCreate: true,
    canRead: true,
    canUpdate: true,
    canDelete: true,
    canManageUsers: true,
    canManageRoles: true,
    canViewReports: true,
    canManageFinance: false,
    canManageBranches: false
  },
  operations_staff: {
    canCreate: true,
    canRead: true,
    canUpdate: true,
    canDelete: false,
    canManageUsers: false,
    canManageRoles: false,
    canViewReports: false,
    canManageFinance: false,
    canManageBranches: false
  },
  finance_accountant: {
    canCreate: true,
    canRead: true,
    canUpdate: true,
    canDelete: false,
    canManageUsers: false,
    canManageRoles: false,
    canViewReports: true,
    canManageFinance: true,
    canManageBranches: false
  },
  customer_support: {
    canCreate: false,
    canRead: true,
    canUpdate: true,
    canDelete: false,
    canManageUsers: false,
    canManageRoles: false,
    canViewReports: false,
    canManageFinance: false,
    canManageBranches: false
  },
  read_only_auditor: {
    canCreate: false,
    canRead: true,
    canUpdate: false,
    canDelete: false,
    canManageUsers: false,
    canManageRoles: false,
    canViewReports: true,
    canManageFinance: false,
    canManageBranches: false
  },
  user: {
    canCreate: false,
    canRead: true,
    canUpdate: false,
    canDelete: false,
    canManageUsers: false,
    canManageRoles: false,
    canViewReports: false,
    canManageFinance: false,
    canManageBranches: false
  }
};

const checkRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    const userRole = req.user.role;

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient permissions.',
        requiredRoles: allowedRoles,
        userRole: userRole
      });
    }

    next();
  };
};

const checkPermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    const userRole = req.user.role;
    const userPermissions = PERMISSIONS[userRole];

    if (!userPermissions || !userPermissions[permission]) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required permission: ${permission}`,
        userRole: userRole
      });
    }

    next();
  };
};

const checkMinimumRole = (minimumRole) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    const userRole = req.user.role;
    const userRoleLevel = ROLE_HIERARCHY[userRole] || 0;
    const requiredRoleLevel = ROLE_HIERARCHY[minimumRole] || 0;

    if (userRoleLevel < requiredRoleLevel) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient role level.',
        minimumRequiredRole: minimumRole,
        userRole: userRole
      });
    }

    next();
  };
};

const attachPermissions = (req, res, next) => {
  if (req.user) {
    req.permissions = PERMISSIONS[req.user.role] || {};
  }
  next();
};

module.exports = {
  ROLES,
  ROLE_HIERARCHY,
  PERMISSIONS,
  checkRole,
  checkPermission,
  checkMinimumRole,
  attachPermissions
};
