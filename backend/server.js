const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();

// Middleware
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://krushal-finance-tracker.vercel.app'
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // allow requests with no origin (like mobile apps or curl)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, true); // soft allow in dev fallback
  },
  credentials: true
}));
app.use(express.json());
app.use(require('./middleware/requestLogger'));

// MongoDB Connection
const mongoUri = process.env.MONGODB_URI;
const mongoOpts = {};
if (process.env.DB_NAME) {
  mongoOpts.dbName = process.env.DB_NAME; // allows using a URI without a trailing /dbname
}

mongoose.connect(mongoUri, mongoOpts)
  .then(() => console.log('✅ DB connected'))
  .catch(err => console.error('❌ DB connection error:', err.message));

// Extra connection diagnostics (optional)
mongoose.connection.on('connected', () => console.log('🔌 Mongoose event: connected'));
mongoose.connection.on('error', (err) => console.error('🛑 Mongoose event error:', err.message));
mongoose.connection.on('disconnected', () => console.warn('⚠️ Mongoose event: disconnected'));

// Health check (quick DB status)
app.get('/api/health', (_req, res) => {
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  res.json({
    status: 'ok',
    db: stateMap[mongoose.connection.readyState],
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
app.listen(PORT, () => {
  console.log('✅ Server started on port ' + PORT);
});