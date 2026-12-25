import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  googleId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true },
  picture: { type: String, default: '' },
  categories: {
    type: [{
      name: { type: String, required: true },
      subCategories: { type: [String], default: [] }
    }],
    default: undefined
  }
}, { timestamps: true });

const expenseSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  description: { type: String, required: true, trim: true, maxlength: 120 },
  amount: { type: Number, required: true, min: 0.01 },
  type: { type: String, enum: ['expense', 'income'], default: 'expense' },
  category: { type: String, required: true, trim: true },
  subCategory: { type: String, trim: true, default: '' },
  date: { type: Date, required: true },
  note: { type: String, trim: true, maxlength: 500, default: '' }
}, { timestamps: true });

export const User = mongoose.model('User', userSchema);
export const Expense = mongoose.model('Expense', expenseSchema);
