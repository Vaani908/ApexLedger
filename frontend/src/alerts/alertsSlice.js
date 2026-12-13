import { createSlice } from '@reduxjs/toolkit';
import { api } from '../api.js';
import { safeThunk } from '../shared/safeThunk.js';

export const fetchAlerts = safeThunk('alerts/fetch', () => api.alerts());

const slice = createSlice({
  name: 'alerts',
  initialState: { items: [], seen: 0, status: 'idle' },
  reducers: {
    markSeen(state) {
      state.seen = state.items.length;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAlerts.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchAlerts.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchAlerts.rejected, (state) => {
        state.status = 'failed';
      });
  },
});

export const { markSeen } = slice.actions;
export default slice.reducer;
