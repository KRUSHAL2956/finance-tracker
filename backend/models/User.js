const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, required: true },

  // Profile
  phone: { type: String, default: '' },
  countryCode: { type: String, default: '+91' },
  currency: { type: String, default: 'INR' },
  timezone: { type: String, default: 'Asia/Kolkata' },
  profilePicture: { type: String, default: null },
  bio: { type: String, default: '' },
  dateOfBirth: { type: String, default: '' },
  occupation: { type: String, default: '' },

  // Preferences
  preferences: {
    theme: { type: String, default: 'light' },
    language: { type: String, default: 'English' },
    dateFormat: { type: String, default: 'DD/MM/YYYY' },
    currencyDisplay: { type: String, default: 'symbol' },
    defaultTransactionType: { type: String, default: 'expense' }
  },

  // Categories
  categories: {
    income: { type: [String], default: ['Salary', 'Business', 'Freelance', 'Investment', 'Other Income'] },
    expense: { type: [String], default: ['Food & Dining', 'Transportation', 'Shopping', 'Entertainment', 'Bills & Utilities', 'Healthcare', 'Education', 'Travel', 'Other Expense'] }
  },

  // Goals (embedded)
  goals: { type: Array, default: [] }
}, { timestamps: true });

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = async function(password) {
  return bcrypt.compare(password, this.password);
};

module.exports = mongoose.model('User', userSchema);
