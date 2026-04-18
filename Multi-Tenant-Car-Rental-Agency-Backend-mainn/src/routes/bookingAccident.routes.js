const express = require('express');
const router = express.Router({ mergeParams: true });
const bookingAccidentController = require('../controllers/bookingAccident.controller');
const authMiddleware = require('../middleware/auth');
const { handleAccidentMediaUpload } = require('../middleware/uploadAccidentMedia');

// All routes require authentication
router.use(authMiddleware);

// Report an accident for a booking (with optional photo/video uploads)
// POST /api/customer/bookings/:id/accidents
router.post('/', handleAccidentMediaUpload, bookingAccidentController.reportAccident);

// Get all accidents for a booking
// GET /api/customer/bookings/:id/accidents
router.get('/', bookingAccidentController.getAccidentsByBooking);

// Get a specific accident
// GET /api/customer/bookings/:id/accidents/:accidentId
router.get('/:accidentId', bookingAccidentController.getAccidentById);

// Update an accident (add more media, update description)
// PUT /api/customer/bookings/:id/accidents/:accidentId
router.put('/:accidentId', handleAccidentMediaUpload, bookingAccidentController.updateAccident);

// Delete a media item from an accident
// DELETE /api/customer/bookings/:id/accidents/:accidentId/media
router.delete('/:accidentId/media', bookingAccidentController.deleteAccidentMediaItem);

module.exports = router;
