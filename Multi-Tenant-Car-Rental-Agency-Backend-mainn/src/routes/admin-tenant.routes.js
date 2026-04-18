const express = require('express');
const router = express.Router();
const adminTenantController = require('../controllers/admin-tenant.controller');
const authenticate = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const adminBranchRoutes = require('./admin-branch.routes');
const adminUserRoutes = require('./admin-user.routes');
const adminBookingRoutes = require('./admin-booking.routes');

// All routes require authentication and admin role
router.use(authenticate);
router.use(authorize('admin'));

// GET /api/admin/tenants - List all tenants
router.get('/', adminTenantController.getAllTenants);

// POST /api/admin/tenants - Create a new tenant
router.post('/', adminTenantController.createTenant);

// GET /api/admin/tenants/:tenantId - Get single tenant
router.get('/:tenantId', adminTenantController.getTenant);

// PUT /api/admin/tenants/:tenantId - Update tenant
router.put('/:tenantId', adminTenantController.updateTenant);

// DELETE /api/admin/tenants/:tenantId - Soft-delete tenant
router.delete('/:tenantId', adminTenantController.deleteTenant);

// PATCH /api/admin/tenants/:tenantId/suspend - Suspend a tenant
router.patch('/:tenantId/suspend', adminTenantController.suspendTenant);

// PATCH /api/admin/tenants/:tenantId/unsuspend - Unsuspend a tenant
router.patch('/:tenantId/unsuspend', adminTenantController.unsuspendTenant);

// Nested branch routes: /api/admin/tenants/:tenantId/branches
router.use('/:tenantId/branches', adminBranchRoutes);

// Nested user routes: /api/admin/tenants/:tenantId/users
router.use('/:tenantId/users', adminUserRoutes);

// Nested booking routes: /api/admin/tenants/:tenantId/bookings
router.use('/:tenantId/bookings', adminBookingRoutes);

module.exports = router;
