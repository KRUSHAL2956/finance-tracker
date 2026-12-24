const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const securityHeaders = require('./middleware/securityHeaders');
const logger = require('./utils/logger');
app.use(securityHeaders);

// Middleware
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://krushal-finance-tracker.vercel.app'
].filter(Boolean);

const cookieParser = require('cookie-parser');

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, or same-origin server calls)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const err = new Error('Not allowed by CORS');
    err.status = 403;
    return callback(err, false);
  },
  credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));
app.use(require('./middleware/requestLogger'));

// MongoDB Connection
async function connectDB(uri = process.env.MONGODB_URI, opts = {}) {
  const mongoOpts = { ...opts };
  if (process.env.DB_NAME && !mongoOpts.dbName) {
    mongoOpts.dbName = process.env.DB_NAME;
  }
  return mongoose.connect(uri, mongoOpts);
}

if (require.main === module) {
  connectDB()
    .then(() => logger.info('db_connected'))
    .catch((err) => logger.error('db_connection_error', { errorMessage: err.message }));
}

mongoose.connection.on('connected', () => logger.info('mongoose_connected'));
mongoose.connection.on('error', (err) => logger.error('mongoose_error', { errorMessage: err.message }));
mongoose.connection.on('disconnected', () => logger.warn('mongoose_disconnected'));

// Health check (quick DB status)
app.get('/api/health', (_req, res) => {
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  const readyState = mongoose.connection.readyState;
  const isHealthy = readyState === 1;
  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'degraded',
    db: stateMap[readyState] || 'unknown',
    uptime: process.uptime(),
    timestamp: Date.now()
  });
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/goals', require('./routes/goals'));
app.use('/api/ai', require('./routes/ai'));

// Serve frontend in production
if (process.env.NODE_ENV === 'production') {
  const clientBuildPath = path.join(__dirname, '../frontend/build');
  app.use(express.static(clientBuildPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientBuildPath, 'index.html'));
  });
}

// 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, message: 'Not Found' });
});

// Error handler (must be last)
app.use(require('./middleware/errorHandler'));


const PORT = process.env.PORT || 5000;
if (require.main === module) {
  const server = app.listen(PORT, () => {
    logger.info('server_started', { port: Number(PORT), nodeEnv: process.env.NODE_ENV || 'development' });
  });

  const gracefulShutdown = async (signal) => {
    logger.info('shutdown_initiated', { signal });
    const forceTimer = setTimeout(() => {
      logger.error('shutdown_forced_timeout');
      process.exit(1);
    }, 10000);
    if (typeof forceTimer.unref === 'function') {
      forceTimer.unref();
    }

    server.close(async () => {
      try {
        await mongoose.disconnect();
        logger.info('shutdown_complete');
        process.exit(0);
      } catch (err) {
        logger.error('shutdown_db_error', { errorMessage: err.message });
        process.exit(1);
      }
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

module.exports = { app, connectDB, allowedOrigins };