import { createSlice } from '@reduxjs/toolkit';
import { api } from '../api.js';
import { safeThunk } from '../shared/safeThunk.js';

export const fetchGroups = safeThunk('groups/fetch', () => api.groups());
export const createGroup = safeThunk('groups/create', async (name) => {
  const made = await api.createGroup(name);
  return { id: made.id, groups: await api.groups() };
});
export const fetchGroup = safeThunk('groups/fetchOne', (id) => api.group(id));
export const addMember = safeThunk('groups/member', async ({ id, email }) => {
  await api.addMember(id, email);
  return api.group(id);
});
export const addGroupExpense = safeThunk('groups/expense', async ({ id, data }) => {
  await api.addGroupExpense(id, data);
  return api.group(id);
});
export const settleUp = safeThunk('groups/settle', async ({ id, data }) => {
  await api.settleUp(id, data);
  return api.group(id);
});

export const deleteGroup = safeThunk(
  'groups/delete',
  async (id) => {
    await api.deleteGroup(id);
    return id;
  }
);

const slice = createSlice({
  name: 'groups',
  initialState: { items: [], detail: null, status: 'idle', detailStatus: 'idle', saving: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchGroups.pending, (state) => {
        if (state.status !== 'succeeded') state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchGroups.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchGroups.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || action.error.message;
      })
      .addCase(createGroup.pending, (state) => {
        state.saving = true;
      })
      .addCase(createGroup.fulfilled, (state, action) => {
        state.saving = false;
        state.items = action.payload.groups;
      })
      .addCase(createGroup.rejected, (state) => {
        state.saving = false;
      })
      .addCase(fetchGroup.pending, (state) => {
        state.detailStatus = 'loading';
        state.detail = null;
        state.error = null;
      })
      .addCase(fetchGroup.fulfilled, (state, action) => {
        state.detailStatus = 'succeeded';
        state.detail = action.payload;
      })
      .addCase(fetchGroup.rejected, (state, action) => {
        state.detailStatus = 'failed';
        state.error = action.payload || action.error.message;
      });
    [addMember, addGroupExpense, settleUp].forEach((thunk) =>
      builder
        .addCase(thunk.pending, (state) => {
          state.saving = true;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.saving = false;
          state.detail = action.payload;
        })
        .addCase(thunk.rejected, (state) => {
          state.saving = false;
        }),
    );
  },
});

export default slice.reducer;
