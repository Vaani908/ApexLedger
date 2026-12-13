import { createSlice } from '@reduxjs/toolkit';
import { api } from '../api.js';
import { safeThunk } from '../shared/safeThunk.js';

export const fetchGoals = safeThunk('goals/fetch', () => api.goals());
export const addGoal = safeThunk('goals/add', async (data) => {
  await api.addGoal(data);
  return api.goals();
});
export const addFunds = safeThunk('goals/funds', async ({ id, total }) => {
  await api.updateGoal(id, total);
  return api.goals();
});
export const removeGoal = safeThunk('goals/remove', async (id) => {
  await api.deleteGoal(id);
  return api.goals();
});

const slice = createSlice({
  name: 'goals',
  initialState: { items: [], status: 'idle', saving: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchGoals.pending, (state) => {
        if (state.status !== 'succeeded') state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchGoals.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchGoals.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || action.error.message;
      });
    [addGoal, addFunds, removeGoal].forEach((thunk) =>
      builder
        .addCase(thunk.pending, (state) => {
          state.saving = true;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.saving = false;
          state.items = action.payload;
        })
        .addCase(thunk.rejected, (state) => {
          state.saving = false;
        }),
    );
  },
});

export default slice.reducer;
