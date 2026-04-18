const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscription.controller');
const authenticate = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

// All routes require authentication and owner role
router.use(authenticate);
router.use(authorize('owner', 'admin'));

// GET /api/tenant/subscription - Get current subscription
router.get('/', subscriptionController.getCurrentSubscription);

// POST /api/tenant/subscription - Subscribe to a plan
router.post('/', subscriptionController.subscribeToPlan);

// PUT /api/tenant/subscription - Change/upgrade plan
router.put('/', subscriptionController.changePlan);

module.exports = router;
