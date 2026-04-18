const express = require('express');
const router = express.Router();
const adminSubscriptionController = require('../controllers/admin-subscription.controller');
const authenticate = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

// All routes require authentication and admin role
router.use(authenticate);
router.use(authorize('admin'));

// GET /api/admin/subscriptions - Get all tenant subscriptions
router.get('/', adminSubscriptionController.getAllTenantSubscriptions);

// GET /api/admin/subscriptions/:tenantId - Get single tenant subscription
router.get('/:tenantId', adminSubscriptionController.getTenantSubscription);

// PUT /api/admin/subscriptions/:tenantId - Update tenant subscription settings
router.put('/:tenantId', adminSubscriptionController.updateTenantSubscription);

// PATCH /api/admin/subscriptions/:tenantId/features/:feature - Toggle a feature
router.patch('/:tenantId/features/:feature', adminSubscriptionController.toggleTenantFeature);

// POST /api/admin/subscriptions/:tenantId/assign-plan - Assign a plan to tenant
router.post('/:tenantId/assign-plan', adminSubscriptionController.assignPlanToTenant);

module.exports = router;
