// middleware/validateBooking.js
//
// Server-side validation for the booking form. The frontend already has
// `required` attributes on its inputs, but client-side checks are trivial to
// bypass (e.g. a direct POST with curl/Postman), so every field is
// re-validated here before it ever reaches the controller or the database.

const { body, validationResult } = require('express-validator');
const Booking = require('../models/Booking');
const { isDateTimeInPast } = require('../utils/dateHelpers');

const bookingValidationRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters')
    .matches(/^[a-zA-Z\s.'-]+$/)
    .withMessage('Name can only contain letters, spaces, and . \' -'),

  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    // Accepts optional leading +, then 7-15 digits, allowing spaces/hyphens
    // in the raw input (they're stripped before the digit-count check).
    .customSanitizer((value) => value.replace(/[\s-]/g, ''))
    .matches(/^\+?\d{7,15}$/)
    .withMessage('Please enter a valid phone number'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail(),

  body('service')
    .trim()
    .notEmpty()
    .withMessage('Please select a service')
    .isIn(Booking.SERVICE_OPTIONS)
    .withMessage('Please select a valid service from the list'),

  body('date')
    .trim()
    .notEmpty()
    .withMessage('Date is required')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Date must be in YYYY-MM-DD format')
    .custom((value) => {
      const parsed = new Date(`${value}T00:00:00Z`);
      if (Number.isNaN(parsed.getTime())) {
        throw new Error('Please enter a valid date');
      }
      return true;
    }),

  body('time')
    .trim()
    .notEmpty()
    .withMessage('Time is required')
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage('Time must be in HH:MM format'),

  body('message')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Message cannot exceed 1000 characters'),

  // Cross-field check: only meaningful once date/time have already passed
  // their own format checks above.
  body('date').custom((value, { req }) => {
    const { time } = req.body;
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      typeof time === 'string' &&
      /^([01]\d|2[0-3]):([0-5]\d)$/.test(time)
    ) {
      if (isDateTimeInPast(value, time)) {
        throw new Error('Please choose a date and time in the future');
      }
    }
    return true;
  }),
];

/**
 * Runs after `bookingValidationRules`. Collects any validation errors and,
 * if present, responds with 400 + the same `{ message: ... }` shape the
 * frontend's catch-all error handling expects (see the fetch() call in
 * index.html — it always reads `result.message`).
 */
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorList = errors.array().map((e) => ({ field: e.path, message: e.msg }));
    return res.status(400).json({
      success: false,
      message: errorList[0].message, // first error, shown directly in the alert()
      errors: errorList,
    });
  }
  next();
}

module.exports = { bookingValidationRules, handleValidationErrors };
