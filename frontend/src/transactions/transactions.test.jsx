import '@testing-library/jest-dom/vitest';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api.js';
import { ToastProvider } from '../shared/ToastContext.jsx';
import Transactions from './Transactions.jsx';
import reducer, { fetchTransactions, saveTransaction } from './transactionsSlice.js';
import { validateTransaction } from './validate.js';

vi.mock('../api.js', () => ({
  api: {
    transactions: vi.fn(),
    categories: vi.fn(),
    accounts: vi.fn(),
    addTransaction: vi.fn(),
    updateTransaction: vi.fn(),
    deleteTransaction: vi.fn(),
  },
}));

const categories = [
  { category_id: 1, name: 'Salary', type: 'income' },
  { category_id: 2, name: 'Food', type: 'expense' },
  { category_id: 3, name: 'Rent', type: 'expense' },
];
const accounts = [{ account_id: 1, account_name: 'Cash', account_type: 'Cash', balance: 5000 }];
const rows = [
  { id: 100, amount: 90000, date: '2026-12-01', note: 'December salary', category: 'Salary', type: 'income', categoryId: 1, accountId: 1, account: 'Cash' },
  ...Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    amount: 100 + i,
    date: `2026-11-${String(i + 1).padStart(2, '0')}`,
    note: i === 3 ? 'Pizza night' : `Expense ${i + 1}`,
    category: 'Food',
    type: 'expense',
    categoryId: 2,
    accountId: 1,
    account: 'Cash',
  })),
];

function setup() {
  const store = configureStore({ reducer: { transactions: reducer } });
  render(
    <Provider store={store}>
      <ToastProvider>
        <Transactions />
      </ToastProvider>
    </Provider>,
  );
  return store;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.transactions.mockResolvedValue(rows);
  api.categories.mockResolvedValue(categories);
  api.accounts.mockResolvedValue(accounts);
});

describe('validateTransaction', () => {
  const good = { categoryId: '2', accountId: '1', amount: '50', date: '2026-12-01', note: '' };
  it('accepts a good form', () => expect(validateTransaction(good)).toEqual({}));
  it('rejects empty and bad values', () => {
    const errors = validateTransaction({ categoryId: '', accountId: '', amount: '-5', date: '', note: '' });
    expect(Object.keys(errors).sort()).toEqual(['accountId', 'amount', 'categoryId', 'date']);
  });
});

describe('transactions slice', () => {
  it('stores the data after a successful fetch', async () => {
    const store = configureStore({ reducer: { transactions: reducer } });
    await store.dispatch(fetchTransactions());
    const state = store.getState().transactions;
    expect(state.status).toBe('succeeded');
    expect(state.items).toHaveLength(13);
  });

  it('keeps the error text when the server refuses (loading to failed)', async () => {
    api.transactions.mockRejectedValue(new Error('Cannot reach the server.'));
    const store = configureStore({ reducer: { transactions: reducer } });
    await store.dispatch(fetchTransactions());
    expect(store.getState().transactions.status).toBe('failed');
    expect(store.getState().transactions.error).toBe('Cannot reach the server.');
  });

  it('calls update when an id is given and add otherwise', async () => {
    api.updateTransaction.mockResolvedValue({});
    api.addTransaction.mockResolvedValue({});
    const store = configureStore({ reducer: { transactions: reducer } });
    await store.dispatch(saveTransaction({ id: 7, data: { amount: 1 } }));
    expect(api.updateTransaction).toHaveBeenCalledWith(7, { amount: 1 });
    await store.dispatch(saveTransaction({ data: { amount: 2 } }));
    expect(api.addTransaction).toHaveBeenCalledWith({ amount: 2 });
  });
});

describe('Transactions page', () => {
  it('shows the first page of 8 rows with pagination', async () => {
    setup();
    expect(await screen.findByText('13 matching transactions')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(9); // header + 8
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(6); // header + 5
  });

  it('filters by search text after the debounce', async () => {
    setup();
    await screen.findByText('13 matching transactions');
    fireEvent.change(screen.getByLabelText('Search transactions'), { target: { value: 'pizza' } });
    expect(await screen.findByText('1 matching transaction')).toBeInTheDocument();
    expect(screen.getByText('Pizza night')).toBeInTheDocument();
  });

  it('filters by type', async () => {
    setup();
    await screen.findByText('13 matching transactions');
    fireEvent.click(within(screen.getByRole('group', { name: 'Type filter' })).getByText('Income'));
    expect(screen.getByText('1 matching transaction')).toBeInTheDocument();
  });

  it('shows validation errors and does not call the server for an empty form', async () => {
    setup();
    await screen.findByText('13 matching transactions');
    fireEvent.click(screen.getByRole('button', { name: '+ Add transaction' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save transaction' }));
    expect(await screen.findByText('Choose a category')).toBeInTheDocument();
    expect(screen.getByText('Enter an amount greater than 0')).toBeInTheDocument();
    expect(api.addTransaction).not.toHaveBeenCalled();
  });

  it('shows the message in a toast when the balance rule refuses the expense', async () => {
    api.addTransaction.mockRejectedValue(new Error('Insufficient balance in the selected account'));
    setup();
    await screen.findByText('13 matching transactions');
    fireEvent.click(screen.getByRole('button', { name: '+ Add transaction' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Category'), { target: { value: '2' } });
    fireEvent.change(within(dialog).getByLabelText('Amount (\u20B9)'), { target: { value: '999999' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save transaction' }));
    await waitFor(() =>
      expect(screen.getByText('Insufficient balance in the selected account')).toBeInTheDocument(),
    );
  });

  it('shows an error with a retry button when loading fails', async () => {
    api.transactions.mockRejectedValue(new Error('Cannot reach the server.'));
    setup();
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
