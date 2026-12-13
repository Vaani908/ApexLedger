import { createSlice } from '@reduxjs/toolkit';
import { api } from '../api.js';
import { safeThunk } from '../shared/safeThunk.js';

// budgets + the monthly report built in api.js
const reload = async () => {
  const [items, report] = await Promise.all([api.budgets(), api.budgetReport()]);
  return { items, report };
};

export const fetchBudgets = safeThunk('budgets/fetch', async () => {
  const [data, categories] = await Promise.all([reload(), api.categories()]);
  return { ...data, categories };
});
export const saveBudget = safeThunk('budgets/save', async ({ id, data }) => {
  if (id) await api.updateBudget(id, data);
  else await api.addBudget(data);
  return reload();
});
export const removeBudget = safeThunk('budgets/remove', async (id) => {
  await api.deleteBudget(id);
  return reload();
});

const slice = createSlice({
  name: 'budgets',
  initialState: { items: [], report: [], categories: [], status: 'idle', saving: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBudgets.pending, (state) => {
        // keep showing the old data while a refresh is running
        if (state.status !== 'succeeded') state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchBudgets.fulfilled, (state, action) => {
        state.status = 'succeeded';
        Object.assign(state, action.payload);
      })
      .addCase(fetchBudgets.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || action.error.message;
      });
    [saveBudget, removeBudget].forEach((thunk) =>
      builder
        .addCase(thunk.pending, (state) => {
          state.saving = true;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.saving = false;
          state.items = action.payload.items;
          state.report = action.payload.report;
        })
        .addCase(thunk.rejected, (state) => {
          state.saving = false;
        }),
    );
  },
});

export default slice.reducer;
