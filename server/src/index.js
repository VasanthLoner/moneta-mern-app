import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import mongoose from 'mongoose';
import {
  Expense,
  User,
  Budget,
  Asset,
  AssetGoal,
  Debt,
  Liability
} from './models.js';

const required = ['MONGODB_URI', 'JWT_SECRET', 'GOOGLE_CLIENT_ID'];
const missing = required.filter((key) => !process.env[key]);

if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}

const app = express();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const allowedOrigins = [
  'http://localhost:5173',
  'https://goindha.netlify.app'
];

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('Not allowed by CORS'));
  }
}));

app.use(express.json({ limit: '1mb' }));

const defaultCategories = [
  {
    name: 'Food',
    type: 'expense',
    subCategories: ['Groceries', 'Restaurants', 'Coffee']
  },
  {
    name: 'Transport',
    type: 'expense',
    subCategories: ['Fuel', 'Public transit', 'Rideshare']
  },
  {
    name: 'Shopping',
    type: 'expense',
    subCategories: ['Clothing', 'Home', 'Electronics']
  },
  {
    name: 'Bills',
    type: 'expense',
    subCategories: ['Utilities', 'Phone', 'Internet']
  },
  {
    name: 'Health',
    type: 'expense',
    subCategories: ['Medical', 'Fitness']
  },
  {
    name: 'Entertainment',
    type: 'expense',
    subCategories: ['Subscriptions', 'Events']
  },
  {
    name: 'Income',
    type: 'income',
    subCategories: ['Salary', 'Freelance', 'Other']
  }
];

function asyncRoute(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}

const authenticate = asyncRoute(async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');

  if (!token) {
    return res.status(401).json({
      message: 'Sign in to continue.'
    });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({
        message: 'Your session has expired. Please sign in again.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (['JsonWebTokenError', 'TokenExpiredError'].includes(error.name)) {
      return res.status(401).json({
        message: 'Your session has expired. Please sign in again.'
      });
    }

    throw error;
  }
});

const isObject = (value) =>
  value && typeof value === 'object' && !Array.isArray(value);

const positiveAmount = (value) =>
  Number.isFinite(Number(value)) && Number(value) > 0;

const validDate = (value) =>
  !Number.isNaN(new Date(value).getTime());

const ownedBy = (req) => ({ user: req.user.id });

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

// Google authentication
app.post('/api/auth/google', asyncRoute(async (req, res) => {
  const credential = req.body?.credential;

  if (!credential) {
    return res.status(400).json({
      message: 'Google credential is required.'
    });
  }

  let ticket;

  try {
    ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });
  } catch {
    return res.status(401).json({
      message: 'Google sign-in could not be verified. Please try again.'
    });
  }

  const profile = ticket.getPayload();

  if (!profile?.sub || !profile.email || !profile.email_verified) {
    return res.status(401).json({
      message: 'Google account could not be verified.'
    });
  }

  const user = await User.findOneAndUpdate(
    { googleId: profile.sub },
    {
      $set: {
        name: profile.name || profile.email,
        email: profile.email,
        picture: profile.picture || ''
      }
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true
    }
  );

  const token = jwt.sign(
    { sub: user.id },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      picture: user.picture
    }
  });
}));

// Transactions / expenses
app.get('/api/expenses', authenticate, asyncRoute(async (req, res) => {
  const expenses = await Expense.find(ownedBy(req))
    .sort({ date: -1, createdAt: -1 })
    .lean();

  res.json(expenses.map((item) => ({
    ...item,
    _id: item._id.toString(),
    date: item.date.toISOString().slice(0, 10)
  })));
}));

function validateExpense(body = {}) {
  if (!isObject(body)) {
    return 'Provide transaction details.';
  }

  if (
    typeof body.description !== 'string' ||
    !body.description.trim() ||
    body.description.trim().length > 120
  ) {
    return 'Description is required and must be 120 characters or fewer.';
  }

  if (!positiveAmount(body.amount)) {
    return 'Amount must be greater than zero.';
  }

  if (!['expense', 'income'].includes(body.type)) {
    return 'Transaction type must be expense or income.';
  }

  if (typeof body.category !== 'string' || !body.category.trim()) {
    return 'Category is required.';
  }

  if (!validDate(body.date)) {
    return 'A valid transaction date is required.';
  }

  if (
    body.subCategory !== undefined &&
    (typeof body.subCategory !== 'string' || body.subCategory.length > 40)
  ) {
    return 'Subcategory must be 40 characters or fewer.';
  }

  if (
    body.note !== undefined &&
    (typeof body.note !== 'string' || body.note.length > 500)
  ) {
    return 'Notes must be 500 characters or fewer.';
  }

  return null;
}

function expenseFields(body) {
  return {
    description: body.description.trim(),
    amount: Number(body.amount),
    type: body.type,
    category: body.category.trim(),
    subCategory: typeof body.subCategory === 'string'
      ? body.subCategory.trim()
      : '',
    date: new Date(body.date),
    note: typeof body.note === 'string'
      ? body.note.trim()
      : ''
  };
}

app.post('/api/expenses', authenticate, asyncRoute(async (req, res) => {
  const error = validateExpense(req.body);

  if (error) {
    return res.status(400).json({ message: error });
  }

  const expense = await Expense.create({
    ...expenseFields(req.body),
    user: req.user.id
  });

  res.status(201).json({
    expense: {
      ...expense.toObject(),
      _id: expense.id,
      date: expense.date.toISOString().slice(0, 10)
    }
  });
}));

app.put('/api/expenses/:id', authenticate, asyncRoute(async (req, res) => {
  const error = validateExpense(req.body);

  if (error) {
    return res.status(400).json({ message: error });
  }

  const expense = await Expense.findOneAndUpdate(
    {
      _id: req.params.id,
      user: req.user.id
    },
    expenseFields(req.body),
    {
      new: true,
      runValidators: true
    }
  );

  if (!expense) {
    return res.status(404).json({
      message: 'Transaction not found.'
    });
  }

  res.json({
    expense: {
      ...expense.toObject(),
      _id: expense.id,
      date: expense.date.toISOString().slice(0, 10)
    }
  });
}));

app.delete('/api/expenses/:id', authenticate, asyncRoute(async (req, res) => {
  const expense = await Expense.findOneAndDelete({
    _id: req.params.id,
    user: req.user.id
  });

  if (!expense) {
    return res.status(404).json({
      message: 'Transaction not found.'
    });
  }

  res.json({ message: 'Transaction deleted.' });
}));
// Categories
app.get('/api/categories', authenticate, (req, res) => {
  const categories = Array.isArray(req.user.categories)
    ? req.user.categories
    : defaultCategories;

  res.json(categories);
});

app.put('/api/categories', authenticate, asyncRoute(async (req, res) => {
  const categories = req.body?.categories;

  if (
    !Array.isArray(categories) ||
    categories.length === 0 ||
    categories.length > 50
  ) {
    return res.status(400).json({
      message: 'Provide between 1 and 50 categories.'
    });
  }

  const normalized = [];
  const names = new Set();

  for (const category of categories) {
    const name = typeof category?.name === 'string'
      ? category.name.trim()
      : '';

    if (
      !name ||
      name.length > 40 ||
      names.has(name.toLowerCase())
    ) {
      return res.status(400).json({
        message: 'Category names must be unique and 1–40 characters long.'
      });
    }

    if (
      !Array.isArray(category.subCategories) ||
      category.subCategories.length > 50 ||
      category.subCategories.some(
        (item) =>
          typeof item !== 'string' ||
          !item.trim() ||
          item.trim().length > 40
      )
    ) {
      return res.status(400).json({
        message: `Invalid subcategories for ${name}.`
      });
    }

    // Keep older categories compatible.
    // Existing "Income" category without a type becomes income.
    const type =
      category.type === 'income' ||
      (!category.type && name.toLowerCase() === 'income')
        ? 'income'
        : 'expense';

    normalized.push({
      name,
      type,
      subCategories: [
        ...new Set(category.subCategories.map((item) => item.trim()))
      ]
    });

    names.add(name.toLowerCase());
  }

  req.user.categories = normalized;
  await req.user.save();

  // Remove budget rows for deleted categories.
  // Historical transactions remain untouched.
  const activeNames = new Set(
    normalized.map((item) => item.name.toLowerCase())
  );

  const userBudgets = await Budget.find(ownedBy(req));

  for (const budget of userBudgets) {
    budget.categories = budget.categories.filter(
      (item) => activeNames.has(item.categoryName.toLowerCase())
    );

    await budget.save();
  }

  res.json({ categories: normalized });
}));

// Generic user-scoped CRUD routes
function registerCrudRoutes({
  path,
  Model,
  singular,
  validate,
  beforeSave
}) {
  app.get(`/api/${path}`, authenticate, asyncRoute(async (req, res) => {
    const query = { user: req.user.id };

    if (path === 'budgets' && req.query.month) {
      query.monthKey = String(req.query.month);
    }

    const records = await Model.find(query)
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();

    res.json(records);
  }));

  app.post(`/api/${path}`, authenticate, asyncRoute(async (req, res) => {
    if (!isObject(req.body)) {
      return res.status(400).json({
        message: `Provide ${singular} details.`
      });
    }

    const error = validate?.(req.body);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const fields = beforeSave
      ? beforeSave(req.body)
      : req.body;

    const record = await Model.create({
      ...fields,
      user: req.user.id
    });

    res.status(201).json({
      [singular]: record
    });
  }));

  app.put(`/api/${path}/:id`, authenticate, asyncRoute(async (req, res) => {
    if (!isObject(req.body)) {
      return res.status(400).json({
        message: `Provide ${singular} details.`
      });
    }

    const error = validate?.(req.body);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const fields = beforeSave
      ? beforeSave(req.body)
      : { ...req.body };

    delete fields.user;

    const record = await Model.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id
      },
      fields,
      {
        new: true,
        runValidators: true
      }
    );

    if (!record) {
      return res.status(404).json({
        message: `${singular} not found.`
      });
    }

    res.json({
      [singular]: record
    });
  }));

  app.delete(`/api/${path}/:id`, authenticate, asyncRoute(async (req, res) => {
    const record = await Model.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id
    });

    if (!record) {
      return res.status(404).json({
        message: `${singular} not found.`
      });
    }

    res.json({
      message: `${singular} deleted.`
    });
  }));
}

// Monthly category budgets
registerCrudRoutes({
  path: 'budgets',
  Model: Budget,
  singular: 'budget',

  validate(body) {
    if (!/^\d{4}-\d{2}$/.test(body.monthKey || '')) {
      return 'Month must use YYYY-MM format.';
    }

    if (!Array.isArray(body.categories)) {
      return 'Budget categories must be an array.';
    }

    if (
      body.categories.some(
        (item) =>
          !item?.categoryName?.trim() ||
          !positiveAmount(item.limit)
      )
    ) {
      return 'Each budget category needs a name and a limit greater than zero.';
    }

    return null;
  },

  beforeSave(body) {
    return {
      monthKey: body.monthKey,
      categories: body.categories.map((item) => ({
        categoryName: item.categoryName.trim(),
        limit: Number(item.limit)
      }))
    };
  }
});

// Assets
registerCrudRoutes({
  path: 'assets',
  Model: Asset,
  singular: 'asset',

  validate(body) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      return 'Asset name is required.';
    }

    if (
      body.currentValue !== undefined &&
      (
        !Number.isFinite(Number(body.currentValue)) ||
        Number(body.currentValue) < 0
      )
    ) {
      return 'Current value cannot be negative.';
    }

    if (
      body.quantity !== undefined &&
      (
        !Number.isFinite(Number(body.quantity)) ||
        Number(body.quantity) < 0
      )
    ) {
      return 'Quantity cannot be negative.';
    }

    return null;
  }
});

// Asset goals
registerCrudRoutes({
  path: 'goals',
  Model: AssetGoal,
  singular: 'goal',

  validate(body) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return 'Goal title is required.';
    }

    if (body.targetDate && !validDate(body.targetDate)) {
      return 'Provide a valid goal target date.';
    }

    if (
      body.targetAmount !== undefined &&
      (
        !Number.isFinite(Number(body.targetAmount)) ||
        Number(body.targetAmount) < 0
      )
    ) {
      return 'Target amount cannot be negative.';
    }

    return null;
  }
});

// Debts
registerCrudRoutes({
  path: 'debts',
  Model: Debt,
  singular: 'debt',

  validate(body) {
    if (!['i_owe', 'they_owe_me'].includes(body.direction)) {
      return 'Debt direction must be i_owe or they_owe_me.';
    }

    if (!positiveAmount(body.originalAmount)) {
      return 'Debt amount must be greater than zero.';
    }

    if (typeof body.person !== 'string' || !body.person.trim()) {
      return 'Person name is required.';
    }

    return null;
  }
});

// Liabilities
registerCrudRoutes({
  path: 'liabilities',
  Model: Liability,
  singular: 'liability',

  validate(body) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      return 'Liability name is required.';
    }

    if (!positiveAmount(body.originalAmount)) {
      return 'Liability amount must be greater than zero.';
    }

    return null;
  }
});
// Debt repayments are embedded in the debt document.
// They do not create transactions.
app.post('/api/debts/:id/repayments', authenticate, asyncRoute(async (req, res) => {
  const { amount, date, note = '' } = req.body || {};

  if (!positiveAmount(amount)) {
    return res.status(400).json({
      message: 'Repayment amount must be greater than zero.'
    });
  }

  if (date && !validDate(date)) {
    return res.status(400).json({
      message: 'Provide a valid repayment date.'
    });
  }

  if (typeof note !== 'string' || note.length > 300) {
    return res.status(400).json({
      message: 'Repayment note must be 300 characters or fewer.'
    });
  }

  const debt = await Debt.findOne({
    _id: req.params.id,
    user: req.user.id
  });

  if (!debt) {
    return res.status(404).json({
      message: 'Debt not found.'
    });
  }

  const alreadyPaid = debt.repayments.reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const remaining = Number(debt.originalAmount) - alreadyPaid;

  if (Number(amount) > remaining) {
    return res.status(400).json({
      message: 'Repayment cannot exceed the remaining balance.'
    });
  }

  debt.repayments.push({
    amount: Number(amount),
    date: date ? new Date(date) : new Date(),
    note: note.trim()
  });

  await debt.save();

  res.status(201).json({ debt });
}));

app.delete(
  '/api/debts/:id/repayments/:repaymentId',
  authenticate,
  asyncRoute(async (req, res) => {
    const debt = await Debt.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!debt) {
      return res.status(404).json({
        message: 'Debt not found.'
      });
    }

    const repayment = debt.repayments.id(req.params.repaymentId);

    if (!repayment) {
      return res.status(404).json({
        message: 'Repayment not found.'
      });
    }

    repayment.deleteOne();
    await debt.save();

    res.json({ debt });
  })
);

// Appearance preferences
app.get('/api/preferences', authenticate, (req, res) => {
  res.json({
    preferences: req.user.preferences || {
      theme: 'light',
      accent: '#8B5CF6',
      glassTint: '#A78BFA'
    }
  });
});

app.put('/api/preferences', authenticate, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const allowed = ['theme', 'accent', 'glassTint'];
  const updates = {};

  for (const key of allowed) {
    if (body[key] !== undefined) {
      if (typeof body[key] !== 'string' || body[key].length > 30) {
        return res.status(400).json({
          message: `Invalid ${key} preference.`
        });
      }

      updates[key] = body[key];
    }
  }

  if (
    updates.theme &&
    !['light', 'dark'].includes(updates.theme)
  ) {
    return res.status(400).json({
      message: 'Theme must be light or dark.'
    });
  }

  req.user.preferences = {
    ...(req.user.preferences?.toObject?.() || req.user.preferences || {}),
    ...updates
  };

  await req.user.save();

  res.json({
    preferences: req.user.preferences
  });
}));

// Central error handler
app.use((error, req, res, next) => {
  console.error(error);

  if (res.headersSent) {
    return next(error);
  }

  if (
    error.name === 'ValidationError' ||
    error.name === 'CastError'
  ) {
    return res.status(400).json({
      message: 'Please check the details and try again.'
    });
  }

  if (error.message?.includes('Token used too early')) {
    return res.status(401).json({
      message: 'Google sign-in expired. Please try again.'
    });
  }

  res.status(500).json({
    message: 'The server could not complete your request.',
    ...(process.env.NODE_ENV !== 'production' && {
      debug: error.message
    })
  });
});

// Database connection and server startup
const PORT = Number(process.env.PORT) || 5000;

try {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 15000
  });

  console.log('MongoDB connected successfully');

  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down...`);

    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

} catch (error) {
  console.error('MongoDB connection failed:', error.message);
  process.exit(1);
}