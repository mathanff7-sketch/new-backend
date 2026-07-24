// middleware/errorHandler.js
//
// Two pieces of "catch-all" middleware, mounted last in server.js:
//   1. notFound     - runs when no route matched the request at all.
//   2. errorHandler - Express's special 4-arg signature; runs whenever any
//                      route/middleware calls next(err) or throws inside an
//                      async handler that's wrapped with asyncHandler.
//
// Both always respond with JSON containing a top-level `message` field.
// This matters because the frontend's fetch() call does
// `const result = await response.json()` unconditionally and then reads
// `result.message` on any non-2xx response — an HTML error page here would
// make that `.json()` call throw and surface a misleading
// "server not running" alert instead of the real problem.

function notFound(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  console.error('[error]', err.stack || err.message);

  // Mongoose validation errors (e.g. from Booking.save() failing schema
  // checks that slipped past express-validator).
  if (err.name === 'ValidationError') {
    const firstMessage = Object.values(err.errors)[0]?.message || 'Invalid data';
    return res.status(400).json({ success: false, message: firstMessage });
  }

  // Malformed ObjectId passed to a route like GET/PATCH /api/bookings/:id
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid booking ID' });
  }

  // express.json() throws this for unparsable request bodies.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Malformed JSON in request body' });
  }

  const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  const message =
    statusCode === 500
      ? 'Something went wrong on our end. Please try again shortly.'
      : err.message;

  res.status(statusCode).json({ success: false, message });
}

module.exports = { notFound, errorHandler };
