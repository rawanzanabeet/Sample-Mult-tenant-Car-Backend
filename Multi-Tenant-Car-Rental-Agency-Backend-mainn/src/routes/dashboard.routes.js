const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');
const authMiddleware = require('../middleware/auth');
const { authorize, requireBusinessUser } = require('../middleware/authorize');

// All routes require authentication and business user
router.use(authMiddleware);
router.use(requireBusinessUser);

// GET /api/branch-manager/dashboard/stats?branchId={id}
router.get(
  '/stats',
  authorize('admin', 'owner', 'branch_manager'),
  dashboardController.getBranchManagerStats
);

// GET /api/branch-manager/dashboard/revenue?branchId={id}&months=6
router.get(
  '/revenue',
  authorize('admin', 'owner', 'branch_manager'),
  dashboardController.getRevenueByMonth
);

// GET /api/branch-manager/dashboard/fleet-status?branchId={id}
router.get(
  '/fleet-status',
  authorize('admin', 'owner', 'branch_manager'),
  dashboardController.getFleetStatus
);

// GET /api/branch-manager/dashboard/weekly-bookings?branchId={id}
router.get(
  '/weekly-bookings',
  authorize('admin', 'owner', 'branch_manager'),
  dashboardController.getWeeklyBookings
);

// GET /api/branch-manager/dashboard/popular-cars?branchId={id}
router.get(
  '/popular-cars',
  authorize('admin', 'owner', 'branch_manager'),
  dashboardController.getPopularCars
);

// GET /api/branch-manager/dashboard/recent-bookings?branchId={id}
router.get(
  '/recent-bookings',
  authorize('admin', 'owner', 'branch_manager'),
  dashboardController.getRecentBookings
);

// GET /api/branch-manager/dashboard/branch-comparison
router.get(
  '/branch-comparison',
  authorize('admin', 'owner', 'branch_manager'),
  dashboardController.getBranchComparison
);

// GET /api/branch-manager/dashboard/staff-comparison?branchId={id}&fromDate={date}&toDate={date}
router.get(
  '/staff-comparison',
  authorize('admin', 'owner', 'branch_manager'),
  dashboardController.getStaffComparison
);

module.exports = router;
