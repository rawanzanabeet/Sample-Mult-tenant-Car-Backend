const express = require('express');
const router = express.Router({ mergeParams: true });
const adminBookingController = require('../controllers/admin-booking.controller');

// GET /api/admin/tenants/:tenantId/bookings
router.get('/', adminBookingController.getAllBookings);

// GET /api/admin/tenants/:tenantId/bookings/:bookingId
router.get('/:bookingId', adminBookingController.getBooking);

module.exports = router;
