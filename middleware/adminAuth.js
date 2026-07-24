// middleware/adminAuth.js
//
// Lightweight protection for the admin endpoints (listing bookings,
// updating a booking's status). There's no login/user-accounts system in
// this project — the frontend doesn't have one either — so instead of
// building a full authentication system, admin routes are protected by a
// single secret key that the business owner keeps private and sends in an
// `x-api-key` header. This is a common, appropriately-sized approach for a
// single-admin small-business tool.
//
// See .env.example for how to generate ADMIN_API_KEY.

function adminAuth(req, res, next) {
  const providedKey = req.get('x-api-key');
  const expectedKey = process.env.ADMIN_API_KEY;

  if (!expectedKey) {
    console.error(
      '[admin] ADMIN_API_KEY is not set in .env — admin routes are locked ' +
        'until it is configured.'
    );
    return res.status(503).json({
      success: false,
      message: 'Admin access is not configured on the server yet.',
    });
  }

  if (!providedKey || providedKey !== expectedKey) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: missing or invalid API key.',
    });
  }

  next();
}

module.exports = adminAuth;
