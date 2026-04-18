const checkTenantAccess = (req, res, next) => {
  try {
    const requestedTenantId = req.params.tenantId || req.body.tenantId || req.query.tenantId;

    if (requestedTenantId && requestedTenantId !== req.tenantId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to access this tenant\'s resources.'
      });
    }

    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error during tenant access check.',
      error: error.message
    });
  }
};

const attachTenantFilter = (req, res, next) => {
  req.tenantFilter = { tenant_id: req.tenantId };
  next();
};

module.exports = {
  checkTenantAccess,
  attachTenantFilter
};
