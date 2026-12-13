import { configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../src/App.jsx';
import { api, tokenStore } from '../src/api.js';
import { AuthProvider } from '../src/auth/AuthContext.jsx';
import { ThemeProvider } from '../src/shared/ThemeContext.jsx';
import { ToastProvider } from '../src/shared/ToastContext.jsx';
import { store } from '../src/store.js';

configure({ asyncUtilTimeout: 8000 });

const countText = () => screen.findByText(/matching transactions?$/);
const rowCount = () => screen.getAllByRole('row').length - 1; 

describe('transactions page against the browser data layer', () => {
  it('lists, searches, filters, adds, refuses an overspend, edits and deletes', async () => {
    const user = userEvent.setup();
    localStorage.clear();

    const email = `txn${Date.now()}@example.com`;
    const session = await api.signup({ firstName: 'Tara', lastName: 'Singh', email, password: 'secret12' });
    tokenStore.set(session.token);

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/transactions']}>
          <AuthProvider>
            <ThemeProvider>
              <ToastProvider>
                <App />
              </ToastProvider>
            </ThemeProvider>
          </AuthProvider>
        </MemoryRouter>
      </Provider>,
    );

    expect(await screen.findByRole('heading', { name: 'Transactions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Overview' })).toBeInTheDocument();
    const first = await countText();
    const total = Number(first.textContent.match(/^(\d+)/)[1]);
    expect(total).toBeGreaterThan(3);
    expect(rowCount()).toBe(Math.min(8, total));

    await user.click(within(screen.getByRole('group', { name: 'Type filter' })).getByText('Income'));
    const income = Number((await countText()).textContent.match(/^(\d+)/)[1]);
    expect(income).toBeGreaterThan(0);
    expect(income).toBeLessThan(total);
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    await waitFor(() => expect(screen.getByText(new RegExp(`^${total} matching`))).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: '+ Add transaction' }));
    await user.click(screen.getByRole('button', { name: 'Save transaction' }));
    expect(await screen.findByText('Choose a category')).toBeInTheDocument();

    const dialog = screen.getByRole('dialog');
    const expenseCategory = within(dialog).getByRole('option', { name: 'Food & Dining' }).value;
    await user.selectOptions(within(dialog).getByLabelText('Category'), expenseCategory);
    await user.type(within(dialog).getByLabelText('Amount (\u20B9)'), '99999999');
    await user.type(within(dialog).getByLabelText('Note'), 'too big');
    await user.click(within(dialog).getByRole('button', { name: 'Save transaction' }));
    expect(await screen.findByText('Insufficient balance in the selected account')).toBeInTheDocument();

    const amount = within(dialog).getByLabelText('Amount (\u20B9)');
    await user.clear(amount);
    await user.type(amount, '25');
    const note = within(dialog).getByLabelText('Note');
    await user.clear(note);
    await user.type(note, 'e2e coffee');
    await user.click(within(dialog).getByRole('button', { name: 'Save transaction' }));
    expect(await screen.findByText('Transaction added')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(new RegExp(`^${total + 1} matching`))).toBeInTheDocument());

    await user.type(screen.getByLabelText('Search transactions'), 'e2e coffee');
    expect(await screen.findByText('1 matching transaction')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit Food & Dining' }));
    const editDialog = screen.getByRole('dialog', { name: 'Edit transaction' });
    const editAmount = within(editDialog).getByLabelText('Amount (\u20B9)');
    expect(editAmount).toHaveValue(25);
    await user.clear(editAmount);
    await user.type(editAmount, '40');
    await user.click(within(editDialog).getByRole('button', { name: 'Save transaction' }));
    expect(await screen.findByText('Transaction updated')).toBeInTheDocument();
    expect(await screen.findByText(/40\.00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete Food & Dining' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Delete transaction' })).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Transaction deleted')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    await waitFor(() => expect(screen.getByText(new RegExp(`^${total} matching`))).toBeInTheDocument());
  });
});
