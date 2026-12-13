import { configureStore } from '@reduxjs/toolkit';
import alertsReducer from './alerts/alertsSlice.js';
import billsReducer from './bills/billsSlice.js';
import budgetsReducer from './budgets/budgetsSlice.js';
import goalsReducer from './goals/goalsSlice.js';
import groupsReducer from './groups/groupsSlice.js';
import newsReducer from './news/newsSlice.js';
import transactionsReducer from './transactions/transactionsSlice.js';

export const store = configureStore({
  reducer: {
    alerts: alertsReducer,
    bills: billsReducer,
    budgets: budgetsReducer,
    goals: goalsReducer,
    groups: groupsReducer,
    news: newsReducer,
    transactions: transactionsReducer,
  },
});
