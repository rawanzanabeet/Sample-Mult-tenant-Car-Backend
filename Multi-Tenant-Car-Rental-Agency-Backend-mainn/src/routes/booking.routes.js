const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/booking.controller');
const authMiddleware = require('../middleware/auth');
const { uploadContract } = require('../middleware/contractUpload');
const { uploadInvoice } = require('../middleware/invoiceUpload');
const bookingAccidentRoutes = require('./bookingAccident.routes');

// All booking routes require authentication
router.use(authMiddleware);

// Create a new booking
router.post('/', bookingController.createBooking);

// Find best available car across all agencies
router.post('/assign-results', bookingController.assignResults);

// Get all bookings for the logged-in customer
router.get('/my-bookings', bookingController.getMyBookings);

// Get a specific booking by ID
router.get('/:id', bookingController.getBookingById);

// Update a booking (notes only for pending bookings)
router.put('/:id', bookingController.updateBooking);

// Cancel a booking
router.post('/:id/cancel', bookingController.cancelBooking);

// Upload signed contract for a booking
router.post('/:id/contracts', uploadContract, bookingController.uploadContract);

// Upload invoice for a booking
router.post('/:id/invoices', uploadInvoice, bookingController.uploadInvoice);

// Nested routes for booking accidents
router.use('/:id/accidents', bookingAccidentRoutes);

module.exports = router;
