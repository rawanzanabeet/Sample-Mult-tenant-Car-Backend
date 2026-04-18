const express = require('express');
const router = express.Router();
const adminDashboardController = require('../controllers/admin-dashboard.controller');
const authenticate = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

router.use(authenticate);
router.use(authorize('admin'));

// GET /api/admin/dashboard/stats
router.get('/stats', adminDashboardController.getStats);

module.exports = router;
