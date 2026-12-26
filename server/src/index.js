
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import mongoose from 'mongoose';
import { Expense, User } from './models.js';

const required = ['MONGODB_URI', 'JWT_SECRET', 'GOOGLE_CLIENT_ID'];

const missing = required.filter((key) => !process.env[key]);

if (missing.length) {
  throw new Error(
    `Missing required environment variables: ${missing.join(', ')}`
  );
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
  { name: 'Food', subCategories: ['Groceries', 'Restaurants', 'Coffee'] },
  { name: 'Transport', subCategories: ['Fuel', 'Public transit', 'Rideshare'] },
  { name: 'Shopping', subCategories: ['Clothing', 'Home', 'Electronics'] },
  { name: 'Bills', subCategories: ['Utilities', 'Phone', 'Internet'] },
  { name: 'Health', subCategories: ['Medical', 'Fitness'] },
  { name: 'Entertainment', subCategories: ['Subscriptions', 'Events'] },
  { name: 'Income', subCategories: ['Salary', 'Freelance', 'Other'] }
];

function asyncRoute(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}

const authenticate = asyncRoute(async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');

  if (!token) {
    return res.status(401).json({ message: 'Sign in to continue.' });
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
    if (
      error.name === 'JsonWebTokenError' ||
      error.name === 'TokenExpiredError'
    ) {
      return res.status(401).json({
        message: 'Your session has expired. Please sign in again.'
      });
    }

    throw error;
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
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
    { new: true, upsert: true, setDefaultsOnInsert: true }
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

// Get expenses
app.get('/api/expenses', authenticate, asyncRoute(async (req, res) => {
  const expenses = await Expense.find({
    user: req.user.id
  }).sort({ date: -1, createdAt: -1 }).lean();

  res.json(expenses.map((expense) => ({
    ...expense,
    _id: expense._id.toString(),
    date: expense.date.toISOString().slice(0, 10)
  })));
}));

function validateExpense(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Provide transaction details.';
  }

  const amount = Number(body.amount);
  const date = new Date(body.date);

  if (
    typeof body.description !== 'string' ||
    !body.description.trim() ||
    body.description.trim().length > 120
  ) {
    return 'Description is required and must be 120 characters or fewer.';
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Amount must be greater than zero.';
  }

  if (!['expense', 'income'].includes(body.type)) {
    return 'Transaction type must be expense or income.';
  }

  if (typeof body.category !== 'string' || !body.category.trim()) {
    return 'Category is required.';
  }

  if (Number.isNaN(date.getTime())) {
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
    note: typeof body.note === 'string' ? body.note.trim() : ''
  };
}

// Create expense
app.post('/api/expenses', authenticate, asyncRoute(async (req, res) => {
  const validation = validateExpense(req.body);

  if (validation) {
    return res.status(400).json({ message: validation });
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

// Update expense
app.put('/api/expenses/:id', authenticate, asyncRoute(async (req, res) => {
  const validation = validateExpense(req.body);

  if (validation) {
    return res.status(400).json({ message: validation });
  }

  const expense = await Expense.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    expenseFields(req.body),
    { new: true, runValidators: true }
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

// Delete expense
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

// Get categories
app.get('/api/categories', authenticate, (req, res) => {
  res.json(
    Array.isArray(req.user.categories)
      ? req.user.categories
      : defaultCategories
  );
});

// Save categories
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
    const name = category && typeof category.name === 'string'
      ? category.name.trim()
      : '';

    if (!name || name.length > 40 || names.has(name.toLowerCase())) {
      return res.status(400).json({
        message: 'Category names must be unique and 1–40 characters long.'
      });
    }

    if (
      !Array.isArray(category.subCategories) ||
      category.subCategories.length > 50
    ) {
      return res.status(400).json({
        message: `Invalid subcategories for ${name}.`
      });
    }

    if (
      category.subCategories.some(
        (item) =>
          typeof item !== 'string' ||
          !item.trim() ||
          item.trim().length > 40
      )
    ) {
      return res.status(400).json({
        message: `Subcategories for ${name} must be 1–40 characters long.`
      });
    }

    const subCategories = [
      ...new Set(category.subCategories.map((item) => item.trim()))
    ];

    normalized.push({ name, subCategories });
    names.add(name.toLowerCase());
  }

  req.user.categories = normalized;
  await req.user.save();

  res.json({ categories: normalized });
}));

// Error handler
app.use((error, req, res, next) => {
  console.error(error);

  if (res.headersSent) return next(error);

  if (
    error.name === 'ValidationError' ||
    error.name === 'CastError'
  ) {
    return res.status(400).json({
      message: 'Please check the transaction details and try again.'
    });
  }

  if (error.message?.includes('Token used too early')) {
    return res.status(401).json({
      message: 'Google sign-in expired. Please try again.'
    });
  }

  res.status(500).json({
    message: 'The server could not complete your request.'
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
