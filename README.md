# Moneta Expense Tracker

A full-stack expense tracker built with React, Redux Toolkit, Express, and MongoDB. It includes a personal dashboard with spending charts, transaction management, custom categories and subcategories, Google sign-in, expense-category spending nudges after more than 10 transactions, an account dropdown with sign-out, and persistent light/dark and accent-color preferences, including a custom color picker.

## Requirements

- Node.js 18+
- MongoDB (local or hosted)
- A Google OAuth 2.0 Client ID configured for the Google Identity Services web client

## Setup

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, a long random `JWT_SECRET`, and `GOOGLE_CLIENT_ID`. Set `CLIENT_ORIGIN` to your client URL if it differs from `http://localhost:5173`.
2. Create `client/.env` and set `VITE_GOOGLE_CLIENT_ID` to the same Google OAuth Client ID. Optionally set `VITE_API_URL` (defaults to `http://localhost:5000/api`).
3. Install dependencies and run both services:

   ```sh
   npm install
   npm --prefix client install
   npm --prefix server install
   npm run dev
   ```

The client runs at `http://localhost:5173`; the API runs at `http://localhost:5000`. Google OAuth's authorized JavaScript origin must include the client URL.

## API

- `POST /api/auth/google` — exchange a Google ID token for a Moneta session
- `GET /api/expenses` — list the signed-in user's transactions
- `POST /api/expenses`, `PUT /api/expenses/:id`, `DELETE /api/expenses/:id` — manage transactions
- `GET /api/categories`, `PUT /api/categories` — read and customize that user's categories
- `GET /api/health` — health check

All expense and category routes require `Authorization: Bearer <session token>`. Transactions and category preferences are scoped to the authenticated user.
# moneta-mern-app
MERN Stack Expense Tracker with Google OAuth Authentication
