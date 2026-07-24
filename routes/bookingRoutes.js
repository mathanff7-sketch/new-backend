// routes/bookingRoutes.js
//
// Maps URLs + HTTP methods to a chain of middleware and a controller
// function. Reading top to bottom of this file should tell you the entire
// shape of the booking API at a glance.

const express = require('express');
const router = express.Router();

const { createBooking, getBookings, updateBookingStatus } = require('../controllers/bookingController');
const { bookingValidationRules, handleValidationErrors } = require('../middleware/validateBooking');
const adminAuth = require('../middleware/adminAuth');
const { bookingLimiter } = require('../middleware/rateLimiter');
const asyncHandler = require('../utils/asyncHandler');

// Public — called directly by the booking form in index.html
router.post(
  '/book',
  bookingLimiter,
  bookingValidationRules,
  handleValidationErrors,
  asyncHandler(createBooking)
);

// Admin-only — view all bookings (optionally filtered)
router.get('/bookings', adminAuth, asyncHandler(getBookings));

// Admin-only — confirm / cancel / complete a booking
router.patch('/bookings/:id', adminAuth, asyncHandler(updateBookingStatus));

module.exports = router;
