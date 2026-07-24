// server.js
//
// Entry point. Responsible for:
//   1. Loading environment variables
//   2. Connecting to MongoDB
//   3. Starting the HTTP server (the app itself is built in app.js)
//
// Run with `npm start` (production) or `npm run dev` (auto-restart on save).

require('dotenv').config();

const createApp = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[server] Listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
});

// Surface anything that would otherwise fail silently.
process.on('unhandledRejection', (err) => {
  console.error('[fatal] Unhandled promise rejection:', err);
});
