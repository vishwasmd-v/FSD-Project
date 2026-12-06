/**
 * MediWise Healthcare Platform
 * Express Server Application & Middleware Pipeline
 * Module: Phase 3
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const { testConnection } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const reminderScheduler = require('./services/reminderScheduler');

// Route Imports
const authRoutes = require('./routes/authRoutes');
const healthRoutes = require('./routes/healthRoutes');
const hospitalRoutes = require('./routes/hospitalRoutes');
const familyRoutes = require('./routes/familyRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const prescriptionRoutes = require('./routes/prescriptionRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust reverse proxy headers (Railway, Render, Nginx) for accurate rate limiting & HTTPS detection
app.set('trust proxy', 1);

// Security Middleware: Helmet for HTTP headers
app.use(helmet());

// Cross-Origin Resource Sharing (CORS) Configuration
const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://fsd-project-eta-ten.vercel.app',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps, curl, postman) or matching allowed origins
    if (!origin || allowedOrigins.indexOf(origin) !== -1 || origin.endsWith('.vercel.app')) {
      callback(null, true);
    } else {
      callback(new Error('CORS policy: Access denied for this origin.'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Body Parsing Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Apply General Rate Limiter to all API routes
app.use('/api', apiLimiter);

// Ensure Private Storage Directory Exists (Outside Public Web Root)
const uploadDir = path.resolve(__dirname, process.env.UPLOAD_DIR || './uploads/reports');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// API Routes Mounting
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/hospitals', hospitalRoutes);
app.use('/api/family', familyRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/reports', reportRoutes);

// Welcome Route
app.get('/', (req, res) => {
  res.status(200).json({
    service: 'MediWise Healthcare Platform Express API',
    status: 'online',
    version: '1.0.0',
    documentation: '/api/health'
  });
});

// Centralized Error Handling
app.use(notFound);
app.use(errorHandler);

// Start Server if run directly
if (require.main === module) {
  testConnection().then((status) => {
    if (status.success) {
      console.log(`✅ MySQL Database connected: ${status.database} (v${status.serverVersion})`);
    } else {
      console.warn(`⚠️ MySQL Database connection warning: ${status.message}`);
    }

    app.listen(PORT, () => {
      console.log(`🚀 MediWise Express Backend running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
      reminderScheduler.startScheduler();
    });
  });
}

module.exports = app;
