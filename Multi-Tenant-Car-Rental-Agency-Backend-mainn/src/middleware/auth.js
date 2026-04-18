const jwt = require('jsonwebtoken');
const { User, Tenant } = require('../models');

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided. Authorization denied.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // For customer users (type=CUSTOMER), tenant_id will be null
    const includeOptions = decoded.tenantId ? [{
      model: Tenant,
      as: 'tenant',
      attributes: ['id', 'name', 'status'],
      required: false
    }] : [];

    const user = await User.findByPk(decoded.userId, {
      include: includeOptions,
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found. Authorization denied.'
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'User account is not active.'
      });
    }

    // Only check tenant status if user is a business user (has tenant) and is not an admin
    if (user.tenant_id && user.tenant && user.role !== 'admin' && user.role !== 'owner') {
      if (user.tenant.status !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'Tenant account is not active.'
        });
      }
    }

    req.user = user;
    req.tenantId = decoded.tenantId;

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token.'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired.'
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Server error during authentication.',
      error: error.message
    });
  }
};

module.exports = authMiddleware;
