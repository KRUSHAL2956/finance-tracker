const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  sessionIdHash: {
    type: String,
    required: true,
    unique: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 } // Automatic MongoDB TTL index clean-up
  },
  lastActivityAt: {
    type: Date,
    default: Date.now
  },
  revokedAt: {
    type: Date,
    default: null
  },
  csrfToken: {
    type: String,
    default: null,
    select: false
  },
  userAgent: {
    type: String,
    default: ''
  },
  ipAddress: {
    type: String,
    default: ''
  }
});

sessionSchema.index({ userId: 1, revokedAt: 1, lastActivityAt: -1 });

module.exports = mongoose.model('Session', sessionSchema);
