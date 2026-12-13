import { createSlice } from '@reduxjs/toolkit';
import { api } from '../api.js';
import { safeThunk } from '../shared/safeThunk.js';

const reload = async () => {
  const [bills, subscriptions] = await Promise.all([api.bills(), api.subscriptions()]);
  return { bills, subscriptions };
};

export const fetchBillsData = safeThunk('bills/fetch', async () => {
  const [data, categories, accounts] = await Promise.all([reload(), api.categories(), api.accounts()]);
  return { ...data, categories, accounts };
});
export const saveItem = safeThunk('bills/save', async ({ kind, id, data }) => {
  if (kind === 'bills') {
    if (id) await api.updateBill(id, data);
    else await api.addBill(data);
  } else if (id) await api.updateSubscription(id, data);
  else await api.addSubscription(data);
  return reload();
});
export const removeItem = safeThunk('bills/remove', async ({ kind, id }) => {
  if (kind === 'bills') await api.deleteBill(id);
  else await api.deleteSubscription(id);
  return reload();
});
export const payBill = safeThunk('bills/pay', async ({ id, accountId }) => {
  await api.payBill(id, accountId);
  const [data, accounts] = await Promise.all([reload(), api.accounts()]);
  return { ...data, accounts };
});
export const flagOverdue = safeThunk('bills/overdue', async () => {
  const result = await api.flagOverdue();
  return { ...(await reload()), result };
});

const slice = createSlice({
  name: 'bills',
  initialState: { bills: [], subscriptions: [], categories: [], accounts: [], status: 'idle', saving: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBillsData.pending, (state) => {
        if (state.status !== 'succeeded') state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchBillsData.fulfilled, (state, action) => {
        state.status = 'succeeded';
        Object.assign(state, action.payload);
      })
      .addCase(fetchBillsData.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || action.error.message;
      });
    [saveItem, removeItem, payBill, flagOverdue].forEach((thunk) =>
      builder
        .addCase(thunk.pending, (state) => {
          state.saving = true;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.saving = false;
          state.bills = action.payload.bills;
          state.subscriptions = action.payload.subscriptions;
          if (action.payload.accounts) state.accounts = action.payload.accounts;
        })
        .addCase(thunk.rejected, (state) => {
          state.saving = false;
        }),
    );
  },
});

export default slice.reducer;
