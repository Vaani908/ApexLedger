import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../api.js';

const messageOf = (error) => error.message || 'Something went wrong';

export const fetchTransactions = createAsyncThunk(
  'transactions/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const [items, categories, accounts] = await Promise.all([
        api.transactions(),
        api.categories(),
        api.accounts(),
      ]);
      return { items, categories, accounts };
    } catch (error) {
      return rejectWithValue(messageOf(error));
    }
  },
);

export const saveTransaction = createAsyncThunk(
  'transactions/save',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      if (id) await api.updateTransaction(id, data);
      else await api.addTransaction(data);
      const [items, accounts] = await Promise.all([api.transactions(), api.accounts()]);
      return { items, accounts };
    } catch (error) {
      return rejectWithValue(messageOf(error));
    }
  },
);

export const removeTransaction = createAsyncThunk(
  'transactions/remove',
  async (id, { rejectWithValue }) => {
    try {
      await api.deleteTransaction(id);
      const [items, accounts] = await Promise.all([api.transactions(), api.accounts()]);
      return { items, accounts };
    } catch (error) {
      return rejectWithValue(messageOf(error));
    }
  },
);

const slice = createSlice({
  name: 'transactions',
  initialState: {
    items: [],
    categories: [],
    accounts: [],
    status: 'idle', 
    saving: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTransactions.pending, (state) => {
        if (state.status !== 'succeeded') state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchTransactions.fulfilled, (state, action) => {
        state.status = 'succeeded';
        Object.assign(state, action.payload);
      })
      .addCase(fetchTransactions.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || action.error.message;
      });

    [saveTransaction, removeTransaction].forEach((thunk) => {
      builder
        .addCase(thunk.pending, (state) => {
          state.saving = true;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.saving = false;
          state.items = action.payload.items;
          state.accounts = action.payload.accounts;
        })
        .addCase(thunk.rejected, (state) => {
          state.saving = false;
        });
    });
  },
});

export default slice.reducer;
