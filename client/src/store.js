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

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong. Please try again.');
  }

  return data;
}

const getList = (data, key) => {
  if (Array.isArray(data)) return data;
  return data[key] || [];
};

const getItem = (data, key) => data[key] || data;

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

export const signIn = createAsyncThunk(
  'app/signIn',
  async (credential) => {
    const data = await request('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential })
    });

    localStorage.setItem('moneta_token', data.token);

    return data.user;
  }
);

// --------------------------------------------------
// EXISTING EXPENSES
// --------------------------------------------------

export const loadAppData = createAsyncThunk(
  'app/loadData',
  async () => {
    const [expenses, categories] = await Promise.all([
      request('/expenses'),
      request('/categories')
    ]);

    return {
      expenses: getList(expenses, 'expenses'),
      categories: getList(categories, 'categories')
    };
  }
);

export const saveExpense = createAsyncThunk(
  'app/saveExpense',
  async (expense) => {
    const isEditing = Boolean(expense._id);

    const data = await request(
      `/expenses${isEditing ? `/${expense._id}` : ''}`,
      {
        method: isEditing ? 'PUT' : 'POST',
        body: JSON.stringify(expense)
      }
    );

    return getItem(data, 'expense');
  }
);

export const removeExpense = createAsyncThunk(
  'app/removeExpense',
  async (id) => {
    await request(`/expenses/${id}`, { method: 'DELETE' });
    return id;
  }
);

// --------------------------------------------------
// CATEGORIES
// --------------------------------------------------

export const saveCategories = createAsyncThunk(
  'app/saveCategories',
  async (categories) => {
    const data = await request('/categories', {
      method: 'PUT',
      body: JSON.stringify({ categories })
    });

    return getList(data, 'categories');
  }
);

// --------------------------------------------------
// REUSABLE RESOURCE HELPERS
// --------------------------------------------------

function createResourceThunks(resource, key) {
  const base = `/${resource}`;

  // Explicit response keys for each resource.
  const itemKeyByResource = {
    budgets: 'budget',
    assets: 'asset',
    goals: 'goal',
    debts: 'debt',
    liabilities: 'liability'
  };

  const itemKey = itemKeyByResource[resource];

  return {
    load: createAsyncThunk(
      `${resource}/load`,
      async (params = {}) => {
        const query = new URLSearchParams(params).toString();
        const data = await request(`${base}${query ? `?${query}` : ''}`);
        return getList(data, key);
      }
    ),

    save: createAsyncThunk(
      `${resource}/save`,
      async (item) => {
        const isEditing = Boolean(item._id);

        const data = await request(
          `${base}${isEditing ? `/${item._id}` : ''}`,
          {
            method: isEditing ? 'PUT' : 'POST',
            body: JSON.stringify(item)
          }
        );

        return getItem(data, itemKey);
      }
    ),

    remove: createAsyncThunk(
      `${resource}/remove`,
      async (id) => {
        await request(`${base}/${id}`, { method: 'DELETE' });
        return id;
      }
    )
  };
}

// --------------------------------------------------
// BUDGETS
// --------------------------------------------------

const budgetThunks = createResourceThunks('budgets', 'budgets');

export const loadBudgets = budgetThunks.load;
export const saveBudget = budgetThunks.save;
export const removeBudget = budgetThunks.remove;

// --------------------------------------------------
// ASSETS
// --------------------------------------------------

const assetThunks = createResourceThunks('assets', 'assets');

export const loadAssets = assetThunks.load;
export const saveAsset = assetThunks.save;
export const removeAsset = assetThunks.remove;

// --------------------------------------------------
// ASSET GOALS
// --------------------------------------------------

const goalThunks = createResourceThunks('goals', 'goals');

export const loadGoals = goalThunks.load;
export const saveGoal = goalThunks.save;
export const removeGoal = goalThunks.remove;

// --------------------------------------------------
// DEBTS
// --------------------------------------------------

const debtThunks = createResourceThunks('debts', 'debts');

export const loadDebts = debtThunks.load;
export const saveDebt = debtThunks.save;
export const removeDebt = debtThunks.remove;

// --------------------------------------------------
// LIABILITIES
// --------------------------------------------------

const liabilityThunks = createResourceThunks('liabilities', 'liabilities');

export const loadLiabilities = liabilityThunks.load;
export const saveLiability = liabilityThunks.save;
export const removeLiability = liabilityThunks.remove;

// --------------------------------------------------
// DEBT REPAYMENTS
// Repayments remain inside the debt record.
// They are NOT added to main expenses.
// --------------------------------------------------

export const addDebtRepayment = createAsyncThunk(
  'debts/addRepayment',
  async ({ debtId, ...repayment }) => {
    const data = await request(`/debts/${debtId}/repayments`, {
      method: 'POST',
      body: JSON.stringify(repayment)
    });

    return getItem(data, 'debt');
  }
);

export const removeDebtRepayment = createAsyncThunk(
  'debts/removeRepayment',
  async ({ debtId, repaymentId }) => {
    const data = await request(
      `/debts/${debtId}/repayments/${repaymentId}`,
      { method: 'DELETE' }
    );

    return getItem(data, 'debt');
  }
);

// --------------------------------------------------
// USER APPEARANCE PREFERENCES
// --------------------------------------------------

export const loadPreferences = createAsyncThunk(
  'preferences/load',
  async () => {
    const data = await request('/preferences');
    return data.preferences || data;
  }
);

export const savePreferences = createAsyncThunk(
  'preferences/save',
  async (preferences) => {
    const data = await request('/preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences)
    });

    return data.preferences || data;
  }
);

// --------------------------------------------------
// INITIAL STATE
// --------------------------------------------------

const initialState = {
  user: null,

  expenses: [],
  categories: [],

  budgets: [],
  assets: [],
  goals: [],
  debts: [],
  liabilities: [],

  preferences: {
    theme: 'light',
    accent: '#8B5CF6',
    glassTint: '#A78BFA'
  },

  error: ''
};

// --------------------------------------------------
// REDUX SLICE
// --------------------------------------------------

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
      state.budgets = [];
      state.assets = [];
      state.goals = [];
      state.debts = [];
      state.liabilities = [];
      state.error = '';

      localStorage.removeItem('moneta_token');
      localStorage.removeItem('moneta_profile');
    },

    clearError(state) {
      state.error = '';
    }
  },

  extraReducers(builder) {
    builder
      // Authentication
      .addCase(signIn.pending, (state) => {
        state.error = '';
      })
      .addCase(signIn.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(signIn.rejected, (state, action) => {
        state.error = action.error.message;
      })

      // Existing app data
      .addCase(loadAppData.pending, (state) => {
        state.error = '';
      })
      .addCase(loadAppData.fulfilled, (state, action) => {
        state.expenses = action.payload.expenses;
        state.categories = action.payload.categories;
      })
      .addCase(loadAppData.rejected, (state, action) => {
        state.error = action.error.message;
      })

      // Expenses
      .addCase(saveExpense.fulfilled, (state, action) => {
        const index = state.expenses.findIndex(
          (item) => item._id === action.payload._id
        );

        if (index >= 0) {
          state.expenses[index] = action.payload;
        } else {
          state.expenses.unshift(action.payload);
        }
      })
      .addCase(removeExpense.fulfilled, (state, action) => {
        state.expenses = state.expenses.filter(
          (item) => item._id !== action.payload
        );
      })

      // Categories
      .addCase(saveCategories.fulfilled, (state, action) => {
        state.categories = action.payload;
      })

      // Budgets
      .addCase(loadBudgets.fulfilled, (state, action) => {
        state.budgets = action.payload;
      })
      .addCase(saveBudget.fulfilled, (state, action) => {
        const index = state.budgets.findIndex(
          (item) => item._id === action.payload._id
        );

        if (index >= 0) {
          state.budgets[index] = action.payload;
        } else {
          state.budgets.unshift(action.payload);
        }
      })
      .addCase(removeBudget.fulfilled, (state, action) => {
        state.budgets = state.budgets.filter(
          (item) => item._id !== action.payload
        );
      })

      // Assets
      .addCase(loadAssets.fulfilled, (state, action) => {
        state.assets = action.payload;
      })
      .addCase(saveAsset.fulfilled, (state, action) => {
        const index = state.assets.findIndex(
          (item) => item._id === action.payload._id
        );

        if (index >= 0) {
          state.assets[index] = action.payload;
        } else {
          state.assets.unshift(action.payload);
        }
      })
      .addCase(removeAsset.fulfilled, (state, action) => {
        state.assets = state.assets.filter(
          (item) => item._id !== action.payload
        );
      })

      // Goals
      .addCase(loadGoals.fulfilled, (state, action) => {
        state.goals = action.payload;
      })
      .addCase(saveGoal.fulfilled, (state, action) => {
        const index = state.goals.findIndex(
          (item) => item._id === action.payload._id
        );

        if (index >= 0) {
          state.goals[index] = action.payload;
        } else {
          state.goals.unshift(action.payload);
        }
      })
      .addCase(removeGoal.fulfilled, (state, action) => {
        state.goals = state.goals.filter(
          (item) => item._id !== action.payload
        );
      })

      // Debts
      .addCase(loadDebts.fulfilled, (state, action) => {
        state.debts = action.payload;
      })
      .addCase(saveDebt.fulfilled, (state, action) => {
        const index = state.debts.findIndex(
          (item) => item._id === action.payload._id
        );

        if (index >= 0) {
          state.debts[index] = action.payload;
        } else {
          state.debts.unshift(action.payload);
        }
      })
      .addCase(removeDebt.fulfilled, (state, action) => {
        state.debts = state.debts.filter(
          (item) => item._id !== action.payload
        );
      })
      .addCase(addDebtRepayment.fulfilled, (state, action) => {
        const index = state.debts.findIndex(
          (item) => item._id === action.payload._id
        );

        if (index >= 0) {
          state.debts[index] = action.payload;
        }
      })
      .addCase(removeDebtRepayment.fulfilled, (state, action) => {
        const index = state.debts.findIndex(
          (item) => item._id === action.payload._id
        );

        if (index >= 0) {
          state.debts[index] = action.payload;
        }
      })

      // Liabilities
      .addCase(loadLiabilities.fulfilled, (state, action) => {
        state.liabilities = action.payload;
      })
      .addCase(saveLiability.fulfilled, (state, action) => {
        const index = state.liabilities.findIndex(
          (item) => item._id === action.payload._id
        );

        if (index >= 0) {
          state.liabilities[index] = action.payload;
        } else {
          state.liabilities.unshift(action.payload);
        }
      })
      .addCase(removeLiability.fulfilled, (state, action) => {
        state.liabilities = state.liabilities.filter(
          (item) => item._id !== action.payload
        );
      })

      // Preferences
      .addCase(loadPreferences.fulfilled, (state, action) => {
        state.preferences = {
          ...state.preferences,
          ...action.payload
        };
      })
      .addCase(savePreferences.fulfilled, (state, action) => {
        state.preferences = {
          ...state.preferences,
          ...action.payload
        };
      })

      // Error handling for all new requests
      .addMatcher(
        (action) =>
          action.type.endsWith('/rejected') &&
          ![
            signIn.rejected.type,
            loadAppData.rejected.type
          ].includes(action.type),
        (state, action) => {
          state.error = action.error.message || 'Request failed.';
        }
      );
  }
});

export const {
  hydrateUser,
  setError,
  signOut,
  clearError
} = appSlice.actions;

export const store = configureStore({
  reducer: {
    app: appSlice.reducer
  }
});