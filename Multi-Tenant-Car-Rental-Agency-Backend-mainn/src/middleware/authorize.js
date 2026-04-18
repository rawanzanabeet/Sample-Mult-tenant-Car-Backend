/**
 * Middleware to check if user has required role(s)
 * @param {string|Array<string>} allowedRoles - Single role or array of allowed roles
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    // Check if user has one of the allowed roles
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this resource.'
      });
    }

    next();
  };
};

/**
 * Middleware to check if user is a business user (not a customer)
 */
const requireBusinessUser = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  if (req.user.type !== 'BUSINESS') {
    return res.status(403).json({
      success: false,
      message: 'This resource is only accessible to business users.'
    });
  }

  if (!req.user.tenant_id) {
    return res.status(403).json({
      success: false,
      message: 'Business user must be associated with a tenant.'
    });
  }

  next();
};

module.exports = {
  authorize,
  requireBusinessUser
};
