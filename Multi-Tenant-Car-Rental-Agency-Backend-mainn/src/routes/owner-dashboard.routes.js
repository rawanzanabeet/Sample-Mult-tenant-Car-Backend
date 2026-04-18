const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');
const activityLogController = require('../controllers/activityLog.controller');
const authMiddleware = require('../middleware/auth');
const { authorize, requireBusinessUser } = require('../middleware/authorize');

// All routes require authentication and business user
router.use(authMiddleware);
router.use(requireBusinessUser);

// GET /api/owner/dashboard/stats
router.get(
  '/stats',
  authorize('admin', 'owner'),
  dashboardController.getOwnerStats
);

// GET /api/owner/dashboard/revenue?months=6
router.get(
  '/revenue',
  authorize('admin', 'owner'),
  dashboardController.getOwnerRevenue
);

// GET /api/owner/dashboard/branch-performance?limit=5
router.get(
  '/branch-performance',
  authorize('admin', 'owner'),
  dashboardController.getBranchPerformance
);

// GET /api/owner/dashboard/user-growth?months=12
router.get(
  '/user-growth',
  authorize('admin', 'owner'),
  dashboardController.getUserGrowth
);

// GET /api/owner/dashboard/top-branches?limit=5
router.get(
  '/top-branches',
  authorize('admin', 'owner'),
  dashboardController.getTopBranches
);

// GET /api/owner/dashboard/activity-logs
router.get(
  '/activity-logs',
  authorize('admin', 'owner'),
  activityLogController.getActivityLogs
);

// GET /api/owner/dashboard/activity-stats
router.get(
  '/activity-stats',
  authorize('admin', 'owner'),
  activityLogController.getActivityStats
);

// GET /api/owner/dashboard/branch-comparison
router.get(
  '/branch-comparison',
  authorize('admin', 'owner'),
  dashboardController.getOwnerBranchComparison
);

module.exports = router;
