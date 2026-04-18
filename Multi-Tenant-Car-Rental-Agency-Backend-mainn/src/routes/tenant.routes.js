const express = require('express');
const router = express.Router();
const {
  getTenantInfo,
  updateTenantInfo,
  uploadTenantLogo
} = require('../controllers/tenant.controller');
const { suspendOwnTenant, unsuspendOwnTenant } = require('../controllers/admin-tenant.controller');
const authMiddleware = require('../middleware/auth');
const { checkRole, ROLES } = require('../middleware/roleAuth');
const { uploadLogo } = require('../middleware/upload');

// All routes require authentication
router.use(authMiddleware);

// Get tenant information
// GET /api/tenant
router.get('/', getTenantInfo);

// Update tenant information (Owner and Admin only)
// PUT /api/tenant
router.put(
  '/',
  checkRole(ROLES.ADMIN, ROLES.OWNER),
  updateTenantInfo
);

// Upload tenant logo (Owner and Admin only)
// PUT /api/tenant/logo
router.put(
  '/logo',
  checkRole(ROLES.ADMIN, ROLES.OWNER),
  uploadLogo,
  uploadTenantLogo
);

// Suspend own tenant (Owner only)
// PATCH /api/tenant/suspend
router.patch(
  '/suspend',
  checkRole(ROLES.OWNER),
  suspendOwnTenant
);

// Unsuspend own tenant (Owner only)
// PATCH /api/tenant/unsuspend
router.patch(
  '/unsuspend',
  checkRole(ROLES.OWNER),
  unsuspendOwnTenant
);

module.exports = router;
