import { createAsyncThunk } from '@reduxjs/toolkit';
export function safeThunk(type, work) {
  return createAsyncThunk(type, async (arg, { rejectWithValue }) => {
    try {
      return await work(arg);
    } catch (error) {
      return rejectWithValue(error.message || 'Something went wrong');
    }
  });
}
