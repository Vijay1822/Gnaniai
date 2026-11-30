const mongoose = require('mongoose');
const dns = require('dns');

// Proactively configure public DNS to prevent SRV resolution timeouts on cloud/local networks
try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch (dnsErr) {
  console.warn('DNS server configuration notice:', dnsErr.message);
}

// Disable query buffering so Mongoose never hangs the server when reconnecting
mongoose.set('bufferCommands', false);

let isConnecting = false;
let connectionPromise = null;
let lastDbError = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // If a connection attempt is already in progress, await the existing promise
  if (connectionPromise) {
    try {
      return await connectionPromise;
    } catch {
      // If the in-flight attempt failed, fall through to retry
    }
  }

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    const noUriErr = new Error('Neither MONGODB_URI nor MONGO_URI is set in environment variables.');
    lastDbError = noUriErr.message;
    throw noUriErr;
  }

  isConnecting = true;
  lastDbError = null;

  connectionPromise = (async () => {
    try {
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 6000,
      });
      console.log(`MongoDB connected: ${conn.connection.host}`);
      console.log(`Database: ${conn.connection.name}`);
      return conn;
    } catch (error) {
      lastDbError = error.message;
      console.error('MongoDB connection error:', error.message);
      if (!process.env.VERCEL) {
        // Only exit on local node if not in serverless context
        process.exit(1);
      }
      throw error;
    } finally {
      isConnecting = false;
      connectionPromise = null;
    }
  })();

  return connectionPromise;
};

const getLastDbError = () => lastDbError;
const isDbConnected = () => mongoose.connection?.readyState === 1;

module.exports = connectDB;
module.exports.getLastDbError = getLastDbError;
module.exports.isDbConnected = isDbConnected;
