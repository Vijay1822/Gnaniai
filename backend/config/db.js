
const mongoose = require('mongoose');
const dns = require('dns');

let isConnecting = false;

const connectDB = async () => {
  if (mongoose.connection.readyState >= 1) {
    return mongoose.connection;
  }

  if (isConnecting) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (mongoose.connection.readyState >= 1) return mongoose.connection;
  }

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/stocksaathi';
  try {
    isConnecting = true;
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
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
          serverSelectionTimeoutMS: 8000,
        });
        isConnecting = false;
        console.log(`MongoDB connected via public DNS: ${conn.connection.host}`);
        return conn;
      } catch (retryErr) {
        isConnecting = false;
        console.error('MongoDB retry failed:', retryErr.message);
        if (!process.env.VERCEL) process.exit(1);
        throw retryErr;
      }
    }
    isConnecting = false;
    console.error('MongoDB connection failed:', error.message);
    if (!process.env.VERCEL) {
      process.exit(1);
    }
    throw error;
  }
};

module.exports = connectDB;
