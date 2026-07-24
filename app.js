// app.js
//
// Builds and configures the Express app: security middleware, parsers,
// routes, and error handlers. Deliberately does NOT connect to MongoDB or
// call app.listen() — that happens in server.js. Splitting it this way
// means the app can be imported and exercised (e.g. with supertest) without
// needing a live database or an open port, and keeps server.js focused
// purely on startup/wiring.

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const bookingRoutes = require('./routes/bookingRoutes');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  // --- Security & parsing middleware -----------------------------------
  app.use(helmet());

  // CORS: in production, lock this down to the exact origin the frontend is
  // served from (set FRONTEND_URL in .env). Falling back to "*" in dev only
  // keeps local testing (e.g. opening index.html directly, or Live Server)
  // friction-free.
  const allowedOrigin = process.env.FRONTEND_URL || '*';
  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST', 'PATCH'],
    })
  );
  if (allowedOrigin === '*' && process.env.NODE_ENV !== 'test') {
    console.warn(
      '[cors] FRONTEND_URL is not set — allowing requests from any origin. ' +
        'Set FRONTEND_URL in .env before going to production.'
    );
  }

  app.use(express.json({ limit: '10kb' })); // small limit: this API only ever receives short form fields
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  // --- Routes -------------------------------------------------------------

  // Health check — useful for Render's health checks / uptime monitors, and
  // for quickly confirming the deployed backend is reachable at all (this is
  // also just the base URL, so hitting it in a browser gives a clear signal
  // instead of a 404).
  app.get('/', (req, res) => {
    res.json({ status: 'ok', service: 'subaluxe-booking-backend' });
  });

  app.get('/health', (req, res) => {
    const dbState = mongoose.connection.readyState; // 1 = connected
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: dbState === 1 ? 'connected' : 'disconnected',
    });
  });

  app.use('/api', apiLimiter, bookingRoutes);

  // --- Catch-alls (must be last) -------------------------------------------
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
