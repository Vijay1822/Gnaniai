
const mongoose = require('mongoose');
const dns = require('dns');

// Disable query buffering so Mongoose never hangs the server when reconnecting
mongoose.set('bufferCommands', false);

let isConnecting = false;
let lastDbError = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (isConnecting) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (mongoose.connection.readyState === 1) return mongoose.connection;
  }

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    const noUriErr = new Error('Neither MONGODB_URI nor MONGO_URI is set in environment variables.');
    lastDbError = noUriErr.message;
    throw noUriErr;
  }

  try {
    isConnecting = true;
    lastDbError = null;
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 4000,
      connectTimeoutMS: 5000,
    });
    isConnecting = false;
    console.log(`MongoDB connected: ${conn.connection.host}`);
    console.log(`Database: ${conn.connection.name}`);
    return conn;
  } catch (error) {
    if (error.message && error.message.includes('querySrv ECONNREFUSED')) {
      console.warn('SRV resolution issue detected. Falling back to public DNS (8.8.8.8)...');
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        const conn = await mongoose.connect(mongoUri, {
          serverSelectionTimeoutMS: 5000,
          connectTimeoutMS: 6000,
        });
        isConnecting = false;
        lastDbError = null;
        console.log(`MongoDB connected via public DNS: ${conn.connection.host}`);
        return conn;
      } catch (retryErr) {
        isConnecting = false;
        lastDbError = retryErr.message;
        console.error('MongoDB retry failed:', retryErr.message);
        if (!process.env.VERCEL) process.exit(1);
        throw retryErr;
      }
    }
    isConnecting = false;
    lastDbError = error.message;
    console.error('MongoDB connection failed:', error.message);
    if (!process.env.VERCEL) {
      process.exit(1);
    }
    throw error;
  }
};

const getLastDbError = () => lastDbError;

module.exports = connectDB;
module.exports.getLastDbError = getLastDbError;
