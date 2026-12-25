import { configureStore, createAsyncThunk, createSlice } from '@reduxjs/toolkit';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const getToken = () => localStorage.getItem('moneta_token');

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...options.headers
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Something went wrong. Please try again.');
  return data;
}

export const signIn = createAsyncThunk('app/signIn', async (credential) => {
  const data = await request('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential })
  });
  localStorage.setItem('moneta_token', data.token);
  return data.user;
});

export const loadAppData = createAsyncThunk('app/loadData', async () => {
  const [expenses, categories] = await Promise.all([
    request('/expenses'),
    request('/categories')
  ]);
  return { expenses, categories };
});

export const saveExpense = createAsyncThunk('app/saveExpense', async (expense) => {
  const isEditing = Boolean(expense._id);
  const data = await request(`/expenses${isEditing ? `/${expense._id}` : ''}`, {
    method: isEditing ? 'PUT' : 'POST',
    body: JSON.stringify(expense)
  });
  return data.expense;
});

export const removeExpense = createAsyncThunk('app/removeExpense', async (id) => {
  await request(`/expenses/${id}`, { method: 'DELETE' });
  return id;
});

export const saveCategories = createAsyncThunk('app/saveCategories', async (categories) => {
  const data = await request('/categories', {
    method: 'PUT',
    body: JSON.stringify({ categories })
  });
  return data.categories;
});

const initialState = {
  user: null,
  expenses: [],
  categories: [],
  loading: false,
  error: ''
};

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    hydrateUser(state, action) {
      state.user = action.payload;
    },
    setError(state, action) {
      state.error = action.payload;
    },
    signOut(state) {
      state.user = null;
      state.expenses = [];
      state.categories = [];
      state.error = '';
      localStorage.removeItem('moneta_token');
    },
    clearError(state) {
      state.error = '';
    }
  },
  extraReducers(builder) {
    builder
      .addCase(signIn.pending, (state) => { state.loading = true; state.error = ''; })
      .addCase(signIn.fulfilled, (state, action) => { state.loading = false; state.user = action.payload; })
      .addCase(signIn.rejected, (state, action) => { state.loading = false; state.error = action.error.message; })
      .addCase(loadAppData.pending, (state) => { state.loading = true; state.error = ''; })
      .addCase(loadAppData.fulfilled, (state, action) => {
        state.loading = false;
        state.expenses = action.payload.expenses;
        state.categories = action.payload.categories;
      })
      .addCase(loadAppData.rejected, (state, action) => { state.loading = false; state.error = action.error.message; })
      .addCase(saveExpense.fulfilled, (state, action) => {
        const index = state.expenses.findIndex((item) => item._id === action.payload._id);
        if (index >= 0) state.expenses[index] = action.payload;
        else state.expenses.unshift(action.payload);
      })
      .addCase(removeExpense.fulfilled, (state, action) => {
        state.expenses = state.expenses.filter((item) => item._id !== action.payload);
      })
      .addCase(saveCategories.fulfilled, (state, action) => { state.categories = action.payload; })
      .addMatcher(
        (action) => [saveExpense.rejected.type, removeExpense.rejected.type, saveCategories.rejected.type].includes(action.type),
        (state, action) => { state.error = action.error.message; }
      );
  }
});

export const { hydrateUser, setError, signOut, clearError } = appSlice.actions;
export const store = configureStore({ reducer: { app: appSlice.reducer } });
