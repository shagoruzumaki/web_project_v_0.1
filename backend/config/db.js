const mongoose = require('mongoose');

/**
 * Connect to MongoDB Atlas using the MONGO_URI environment variable.
 */
async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri || uri === 'paste_your_mongodb_atlas_uri_here') {
    throw new Error('MONGO_URI is missing or not configured in backend/.env');
  }

  const conn = await mongoose.connect(uri);
  console.log(`MongoDB Atlas connected: ${conn.connection.host}`);
  return conn;
}

module.exports = connectDB;
