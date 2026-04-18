const express = require('express');
const router = express.Router();
const businessBookingController = require('../controllers/business-booking.controller');
const authMiddleware = require('../middleware/auth');
const { authorize, requireBusinessUser } = require('../middleware/authorize');
const bookingAccidentRoutes = require('./bookingAccident.routes');

// All routes require authentication and business user
router.use(authMiddleware);
router.use(requireBusinessUser);

// Get all bookings for the tenant (owner and managers)
router.get(
  '/',
  authorize('admin', 'owner', 'branch_manager', 'operations_staff'),
  businessBookingController.getAllBookings
);


// Get SLA report for bookings
router.get(
  '/sla',
  authorize('admin', 'owner', 'branch_manager', 'operations_staff'),
  businessBookingController.getBookingsSLA
);


// Get bookings for a specific branch
router.get(
  '/branch/:branchId',
  authorize('admin', 'owner', 'branch_manager', 'operations_staff'),
  businessBookingController.getBranchBookings
);

// Get a specific booking by ID
router.get(
  '/:id',
  authorize('admin', 'owner', 'branch_manager', 'operations_staff'),
  businessBookingController.getBookingById
);

// Update booking status
router.put(
  '/:id/status',
  authorize('admin', 'owner', 'branch_manager'),
  businessBookingController.updateBookingStatus
);

// Activate booking (customer picked up car)
router.post(
  '/:id/activate',
  authorize('admin', 'owner', 'branch_manager', 'operations_staff'),
  businessBookingController.activateBooking
);

// Complete booking and return car to system
router.post(
  '/:id/complete',
  authorize('admin', 'owner', 'branch_manager', 'operations_staff'),
  businessBookingController.completBooking
);

// Cancel booking
router.post(
  '/:id/cancel',
  authorize('admin', 'owner', 'branch_manager'),
  businessBookingController.cancelBooking
);

// Nested routes for booking accidents
router.use('/:id/accidents', bookingAccidentRoutes);

module.exports = router;
