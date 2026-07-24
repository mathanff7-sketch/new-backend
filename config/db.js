// config/db.js
//
// Sets up and manages the MongoDB connection using Mongoose.
// Kept in its own file so server.js stays focused on the HTTP side of things.

const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    // Fail loudly and immediately rather than letting the app run in a broken state.
    console.error(
      '[db] MONGODB_URI is not set. Add it to your .env file (see .env.example).'
    );
    process.exit(1);
  }

  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri);
    console.log(`[db] MongoDB connected: ${mongoose.connection.host}`);
  } catch (err) {
    console.error('[db] MongoDB connection failed:', err.message);
    console.error(
      '[db] Double check MONGODB_URI in your .env — common causes are a wrong ' +
        'password, a database user that was not granted access, or your current ' +
        'IP not being whitelisted in Atlas Network Access.'
    );
    process.exit(1);
  }

  // Log unexpected disconnects/errors after the initial connection succeeds,
  // instead of crashing the whole process — Mongoose will attempt to reconnect
  // automatically for transient network issues.
  mongoose.connection.on('error', (err) => {
    console.error('[db] MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected. Mongoose will try to reconnect.');
  });
}

module.exports = connectDB;
