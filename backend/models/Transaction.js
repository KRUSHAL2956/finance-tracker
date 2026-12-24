const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  description: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  amount: {
    type: Number,
    required: true,
    validate: {
      validator: (v) => typeof v === 'number' && Number.isFinite(v) && v !== 0,
      message: 'Amount must be a finite non-zero number'
    }
  },
  type: { type: String, enum: ['income', 'expense'], required: true },
  date: { type: Date, default: Date.now, required: true },
  icon: { type: String, default: 'account_balance_wallet' }
}, { timestamps: true });

// Primary index for user-scoped sorted listing & date-range queries
transactionSchema.index({ userId: 1, date: -1, _id: -1 });
// Secondary index for type-filtered queries
transactionSchema.index({ userId: 1, type: 1, date: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
