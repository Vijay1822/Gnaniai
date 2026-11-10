require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const connectDB = require('./config/db');
const productRoutes = require('./routes/productRoutes');
const businessRoutes = require('./routes/businessRoutes');
const detectiveRoutes = require("./routes/detective");
const salesRoutes = require("./routes/sales");
const voiceRoutes = require('./routes/voiceRoutes');
const voiceAssistantRoutes = require("./routes/voiceAssistantRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const copilotRoutes = require("./routes/copilotRoutes");


const app = express();
app.use(
  cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "x-business-id", "Authorization"],
  })
);

app.use(express.json());

app.use("/api/copilot", copilotRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use(cors());
app.use(express.json());
app.use("/api/detective", detectiveRoutes);
app.use(helmet());
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());
app.use('/api/businesses', businessRoutes);
app.use('/api/products', productRoutes);
app.use("/api/sales", salesRoutes);
app.use('/api/voice', voiceRoutes);
app.use("/api/voice-assistant", voiceAssistantRoutes);

app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to StockSaathi AI API',
    status: 'running',
    version: '1.0.0',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'StockSaathi AI backend is healthy',
  });
});

const startServer = async () => {
  await connectDB();

  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`StockSaathi AI server running on http://localhost:${PORT}`);
  });
};



startServer();
