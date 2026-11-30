const fs = require('fs');
const path = require('path');

const localEnv = path.join(__dirname, '.env');
const rootEnv = path.join(__dirname, '..', '.env');
if (fs.existsSync(localEnv)) {
  require('dotenv').config({ path: localEnv });
} else if (fs.existsSync(rootEnv)) {
  require('dotenv').config({ path: rootEnv });
} else {
  require('dotenv').config();
}

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connectDB = require('./config/db');
const { ensureDemoBusiness, seedDemoData } = require('./utils/demoSeed');

const productRoutes = require('./routes/productRoutes');
const businessRoutes = require('./routes/businessRoutes');
const detectiveRoutes = require('./routes/detective');
const salesRoutes = require('./routes/sales');
const voiceRoutes = require('./routes/voiceRoutes');
const voiceAssistantRoutes = require('./routes/voiceAssistantRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const copilotRoutes = require('./routes/copilotRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const purchaseOrderRoutes = require('./routes/purchaseOrderRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-business-id', 'Authorization'],
  })
);
app.use(express.json({ limit: '5mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/purchase-orders', purchaseOrderRoutes);
app.use('/api/detective', detectiveRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/copilot', copilotRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/voice-assistant', voiceAssistantRoutes);

app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to StockSaathi AI API',
    status: 'running',
    version: '2.0.0',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'StockSaathi AI backend is healthy',
  });
});

// Central error handler
app.use((err, req, res, next) => {
  console.error('Unhandled API Error:', err);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

const startServer = async () => {
  await connectDB();
  try {
    const demoBusiness = await ensureDemoBusiness();
    await seedDemoData(demoBusiness._id, { forceReset: false });
    console.log(`Demo business ready: ${demoBusiness.businessName} (${demoBusiness._id})`);
  } catch (err) {
    console.error('Demo initialization note:', err.message);
  }

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`StockSaathi AI server running on http://localhost:${PORT}`);
  });
};

startServer();
