
import mongoose from 'mongoose';

// --------------------------------------------------
// USER
// --------------------------------------------------

const userSchema = new mongoose.Schema({
  googleId: {
    type: String,
    required: true,
    unique: true
  },

  name: {
    type: String,
    required: true
  },

  email: {
    type: String,
    required: true
  },

  picture: {
    type: String,
    default: ''
  },

  categories: {
  type: [{
    name: {
      type: String,
      required: true,
      trim: true
    },

    type: {
      type: String,
      enum: ['expense', 'income'],
      default: 'expense'
    },

    subCategories: {
      type: [String],
      default: []
    }
  }],
  default: undefined
},

  preferences: {
    theme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light'
    },
    accent: {
      type: String,
      default: '#8B5CF6'
    },
    glassTint: {
      type: String,
      default: '#A78BFA'
    }
  }

}, { timestamps: true });

// --------------------------------------------------
// EXPENSES / TRANSACTIONS
// --------------------------------------------------

const expenseSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120
  },

  amount: {
    type: Number,
    required: true,
    min: 0.01
  },

  type: {
    type: String,
    enum: ['expense', 'income'],
    default: 'expense'
  },

  category: {
    type: String,
    required: true,
    trim: true
  },

  subCategory: {
    type: String,
    trim: true,
    default: ''
  },

  date: {
    type: Date,
    required: true
  },

  note: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  }

}, { timestamps: true });

// --------------------------------------------------
// BUDGETS
// --------------------------------------------------

const budgetCategorySchema = new mongoose.Schema({
  categoryName: {
    type: String,
    required: true,
    trim: true
  },

  limit: {
    type: Number,
    required: true,
    min: 0.01
  }
}, { _id: false });

const budgetSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  monthKey: {
    type: String,
    required: true,
    match: /^\d{4}-(0[1-9]|1[0-2])$/
  },

  categories: {
    type: [budgetCategorySchema],
    default: []
  }

}, { timestamps: true });

budgetSchema.index(
  { user: 1, monthKey: 1 },
  { unique: true }
);

// --------------------------------------------------
// ASSETS
// --------------------------------------------------

const assetSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },

  assetType: {
    type: String,
    default: 'other',
    trim: true
  },

  quantity: {
    type: Number,
    min: 0,
    default: 0
  },

  unit: {
    type: String,
    default: '',
    trim: true
  },

  purchaseValue: {
    type: Number,
    min: 0,
    default: 0
  },

  currentValue: {
    type: Number,
    min: 0,
    default: 0
  },

  acquiredAt: {
    type: Date,
    default: null
  },

  notes: {
    type: String,
    maxlength: 500,
    default: ''
  }

}, { timestamps: true });

// --------------------------------------------------
// ASSET GOALS
// --------------------------------------------------

const assetGoalSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120
  },

  description: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },

  targetAmount: {
    type: Number,
    min: 0,
    default: 0
  },

  targetQuantity: {
    type: Number,
    min: 0,
    default: 0
  },

  unit: {
    type: String,
    default: '',
    trim: true
  },

  targetDate: {
    type: Date,
    default: null
  },

  status: {
    type: String,
    enum: ['active', 'completed'],
    default: 'active'
  },

  completedAt: {
    type: Date,
    default: null
  }

}, { timestamps: true });

// --------------------------------------------------
// DEBTS
// Repayments are embedded here.
// They are NOT main transactions.
// --------------------------------------------------

const repaymentSchema = new mongoose.Schema({
  amount: {
    type: Number,
    required: true,
    min: 0.01
  },

  date: {
    type: Date,
    default: Date.now
  },

  note: {
    type: String,
    trim: true,
    maxlength: 300,
    default: ''
  }

}, { timestamps: true });

const debtSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  direction: {
    type: String,
    enum: ['i_owe', 'they_owe_me'],
    required: true
  },

  person: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },

  title: {
    type: String,
    trim: true,
    maxlength: 120,
    default: ''
  },

  description: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },

  originalAmount: {
    type: Number,
    required: true,
    min: 0.01
  },

  repayments: {
    type: [repaymentSchema],
    default: []
  },

  dueDate: {
    type: Date,
    default: null
  },

  notes: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  }

}, { timestamps: true });

// --------------------------------------------------
// LIABILITIES
// --------------------------------------------------

const liabilitySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120
  },

  category: {
    type: String,
    trim: true,
    default: 'other'
  },

  originalAmount: {
    type: Number,
    required: true,
    min: 0.01
  },

  outstandingAmount: {
    type: Number,
    min: 0,
    default: 0
  },

  dueDate: {
    type: Date,
    default: null
  },

  notes: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },

  status: {
    type: String,
    enum: ['active', 'settled'],
    default: 'active'
  }

}, { timestamps: true });

// --------------------------------------------------
// MODEL EXPORTS
// --------------------------------------------------

export const User =
  mongoose.models.User ||
  mongoose.model('User', userSchema);

export const Expense =
  mongoose.models.Expense ||
  mongoose.model('Expense', expenseSchema);

export const Budget =
  mongoose.models.Budget ||
  mongoose.model('Budget', budgetSchema);

export const Asset =
  mongoose.models.Asset ||
  mongoose.model('Asset', assetSchema);

export const AssetGoal =
  mongoose.models.AssetGoal ||
  mongoose.model('AssetGoal', assetGoalSchema);

export const Debt =
  mongoose.models.Debt ||
  mongoose.model('Debt', debtSchema);

export const Liability =
  mongoose.models.Liability ||
  mongoose.model('Liability', liabilitySchema);
