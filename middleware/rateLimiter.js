// middleware/rateLimiter.js
//
// Two rate limiters:
//   - apiLimiter: a loose, general baseline applied to the whole /api surface.
//   - bookingLimiter: a tighter limit applied only to POST /api/book, since
//     that's a public, unauthenticated endpoint that writes to the database
//     and triggers two emails — the endpoint most worth protecting from a
//     script spamming it with fake appointments.

const rateLimit = require('express-rate-limit');

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: Number(process.env.API_RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
});

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: Number(process.env.BOOKING_RATE_LIMIT_MAX) || 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many booking attempts from this device. Please try again in a while, or call us directly.',
  },
});

module.exports = { apiLimiter, bookingLimiter };
