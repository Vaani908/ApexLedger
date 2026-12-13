import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../src/App.jsx';
import { api, tokenStore } from '../src/api.js';
import { AuthProvider } from '../src/auth/AuthContext.jsx';
import { ToastProvider } from '../src/shared/ToastContext.jsx';
import { store } from '../src/store.js';

configure({ asyncUtilTimeout: 9000 });

const stamp = Date.now();
const iso = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function renderAt(path) {
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </Provider>,
  );
}

const goTo = (user, name) => user.click(screen.getByRole('button', { name }));

describe('whole app against the browser data layer', () => {
  it('dashboard, budgets, goals, groups, bills, reports, insights, alerts and theme', async () => {
    const user = userEvent.setup();
    localStorage.clear();

    const friendEmail = `friend${stamp}@example.com`;
    await api.signup({ firstName: 'Fiona', lastName: 'Friend', email: friendEmail, password: 'secret12' });
    const me = await api.signup({ firstName: 'Tara', lastName: 'Singh', email: `tara${stamp}@example.com`, password: 'secret12' });
    tokenStore.set(me.token);

    const first = renderAt('/dashboard');
    expect(await screen.findByText('Welcome back, Tara')).toBeInTheDocument();
    expect(screen.getByText('Total balance')).toBeInTheDocument();
    expect(await screen.findByText('Recent transactions')).toBeInTheDocument();
    expect(screen.getByText('Currency exchange')).toBeInTheDocument();
    expect(screen.getAllByText(/^Savings goals$/)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Transfer' }));
    let dlg = screen.getByRole('dialog');
    await user.click(within(dlg).getByRole('button', { name: 'Transfer' }));
    expect(await within(dlg).findByText('Choose the account to move money to')).toBeInTheDocument();
    const toSelect = within(dlg).getByLabelText('To');
    await user.selectOptions(toSelect, toSelect.querySelectorAll('option')[2].value);
    await user.type(within(dlg).getByLabelText('Amount (\u20B9)'), '10');
    await user.click(within(dlg).getByRole('button', { name: 'Transfer' }));
    expect(await screen.findByText('Transfer successful')).toBeInTheDocument();

    await goTo(user, 'Budgets');
    expect(await screen.findByRole('heading', { name: 'Budgets' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: '+ New budget' }));
    dlg = screen.getByRole('dialog');
    await user.click(within(dlg).getByRole('button', { name: 'Save budget' }));
    expect(await within(dlg).findByText('Choose a category')).toBeInTheDocument();
    await user.selectOptions(within(dlg).getByLabelText('Category'), within(dlg).getByRole('option', { name: 'Shopping' }).value);
    await user.type(within(dlg).getByLabelText('Monthly limit (\u20B9)'), '100');
    await user.click(within(dlg).getByRole('button', { name: 'Save budget' }));
    expect(await screen.findByText('Budget saved')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Edit Shopping budget' }));
    dlg = screen.getByRole('dialog', { name: 'Edit budget' });
    const limit = within(dlg).getByLabelText('Monthly limit (\u20B9)');
    await user.clear(limit);
    await user.type(limit, '150');
    await user.click(within(dlg).getByRole('button', { name: 'Save budget' }));
    expect(await screen.findByText('Budget updated')).toBeInTheDocument();

    const categories = await api.categories();
    const accounts = await api.accounts();
    const shopping = categories.find((c) => c.name === 'Shopping');
    await api.addTransaction({ accountId: accounts[0].account_id, categoryId: shopping.category_id, amount: 130, date: iso(0), note: 'alert test' });
    await goTo(user, 'Goals'); 
    expect(await screen.findByRole('button', { name: /Alerts \([1-9]\d* new\)/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Alerts/ }));
    expect(await screen.findByRole('region', { name: 'Alerts' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Alerts/ })); 

    await goTo(user, 'Budgets');
    await user.click(await screen.findByRole('button', { name: 'Delete Shopping budget' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Delete budget' })).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Budget deleted')).toBeInTheDocument();

    await goTo(user, 'Goals');
    await user.click(await screen.findByRole('button', { name: '+ New goal' }));
    dlg = screen.getByRole('dialog', { name: 'New goal' });
    await user.click(within(dlg).getByRole('button', { name: 'Create goal' }));
    expect(await within(dlg).findByText('Enter a goal name')).toBeInTheDocument();
    await user.type(within(dlg).getByLabelText('Goal name'), 'Laptop');
    await user.type(within(dlg).getByLabelText('Target amount (\u20B9)'), '50000');
    await user.type(within(dlg).getByLabelText('Already saved (\u20B9)'), '1000');
    fireEvent.change(within(dlg).getByLabelText('Target date'), { target: { value: iso(200) } });
    await user.click(within(dlg).getByRole('button', { name: 'Create goal' }));
    expect(await screen.findByText('Goal created')).toBeInTheDocument();
    expect(await screen.findByText('Laptop')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Add funds' })[0]);
    dlg = screen.getByRole('dialog');
    await user.type(within(dlg).getByLabelText('Amount (\u20B9)'), '2000');
    await user.click(within(dlg).getByRole('button', { name: 'Add funds' }));
    expect(await screen.findByText('Funds added')).toBeInTheDocument();
    expect(await screen.findByText(/3,000\.00/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete Laptop' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Delete goal' })).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Goal deleted')).toBeInTheDocument();

    await goTo(user, 'Groups');
    await user.click(await screen.findByRole('button', { name: '+ New group' }));
    dlg = screen.getByRole('dialog', { name: 'New group' });
    await user.click(within(dlg).getByRole('button', { name: 'Create group' }));
    expect(await within(dlg).findByText('Enter a group name')).toBeInTheDocument();
    await user.type(within(dlg).getByLabelText('Group name'), 'Goa Trip');
    await user.click(within(dlg).getByRole('button', { name: 'Create group' }));
    expect(await screen.findByRole('heading', { name: 'Goa Trip' })).toBeInTheDocument(); 

    await user.click(screen.getByRole('button', { name: '+ Add member' }));
    dlg = screen.getByRole('dialog', { name: 'Add member' });
    await user.type(within(dlg).getByLabelText("Friend's email"), 'nobody@nowhere.test');
    await user.click(within(dlg).getByRole('button', { name: 'Add member' }));
    expect(await screen.findByText(/No user with this email/)).toBeInTheDocument();
    await user.clear(within(dlg).getByLabelText("Friend's email"));
    await user.type(within(dlg).getByLabelText("Friend's email"), friendEmail);
    await user.click(within(dlg).getByRole('button', { name: 'Add member' }));
    expect(await screen.findByText('Member added')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+ Add expense' }));
    dlg = screen.getByRole('dialog', { name: 'Add shared expense' });
    await user.type(within(dlg).getByLabelText('Description'), 'Cab to airport');
    await user.type(within(dlg).getByLabelText('Amount (\u20B9)'), '1200');
    await user.click(within(dlg).getByRole('button', { name: 'Split expense' }));
    expect(await screen.findByText('Expense split')).toBeInTheDocument();
    expect(await screen.findByText('Cab to airport')).toBeInTheDocument();
    expect(await screen.findByText(/2 people/)).toBeInTheDocument();
    const balances = await screen.findAllByText(/600\.00/);
    expect(balances.length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Settle up' }));
    dlg = screen.getByRole('dialog', { name: 'Settle up' });
    expect(within(dlg).getByLabelText('Amount (\u20B9)')).toHaveValue(600);
    await user.click(within(dlg).getByRole('button', { name: 'Record settlement' }));
    expect(await screen.findByText('Settlement recorded')).toBeInTheDocument();

    await goTo(user, 'Insights');
    expect(await screen.findByText('Income vs expenses')).toBeInTheDocument();
    expect(screen.getByText('Net savings trend')).toBeInTheDocument();
    first.unmount();

    const bills = renderAt('/bills-subscriptions');
    expect(await screen.findByRole('heading', { name: /Bills & Subscriptions/ })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: '+ Add bill' }));
    dlg = screen.getByRole('dialog');
    await user.click(within(dlg).getByRole('button', { name: 'Save item' }));
    expect(await within(dlg).findByText('Enter a name.')).toBeInTheDocument();
    await user.type(within(dlg).getByLabelText('Bill name'), 'Electricity e2e');
    const utilities = within(dlg).getByRole('option', { name: 'Utilities' }).value;
    await user.selectOptions(within(dlg).getByLabelText('Category'), utilities);
    await user.type(within(dlg).getByLabelText('Amount (\u20B9)'), '500');
    fireEvent.change(within(dlg).getByLabelText('Due date'), { target: { value: iso(-3) } });
    await user.click(within(dlg).getByRole('button', { name: 'Save item' }));
    expect(await screen.findByText('Bill added.')).toBeInTheDocument();
    expect(await screen.findByText('Electricity e2e')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Flag overdue' })); 
    expect(await screen.findByText(/bill\(s\) marked overdue/)).toBeInTheDocument();
    const card = (await screen.findByText('Electricity e2e')).closest('article');
    expect(within(card).getByText('Overdue')).toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: 'Pay' }));
    dlg = screen.getByRole('dialog', { name: 'Pay bill' });
    await user.click(within(dlg).getByRole('button', { name: 'Pay now' }));
    expect(await screen.findByText(/Bill paid/)).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByText('Electricity e2e').closest('article')).getByText('Paid')).toBeInTheDocument());

    await user.click(screen.getByRole('tab', { name: /Subscriptions/ }));
    await user.click(screen.getByRole('button', { name: '+ Add subscription' }));
    dlg = screen.getByRole('dialog');
    await user.type(within(dlg).getByLabelText('Service name'), 'Music plan e2e');
    await user.selectOptions(within(dlg).getByLabelText('Category'), within(dlg).getByRole('option', { name: 'Entertainment' }).value);
    await user.type(within(dlg).getByLabelText('Amount (\u20B9)'), '199');
    await user.click(within(dlg).getByRole('button', { name: 'Save item' }));
    expect(await screen.findByText('Subscription added.')).toBeInTheDocument();
    const sub = (await screen.findByText('Music plan e2e')).closest('article');
    await user.click(within(sub).getByRole('button', { name: 'Pause' }));
    expect(await screen.findByText('Subscription paused.')).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByText('Music plan e2e').closest('article')).getByText('Paused')).toBeInTheDocument());
    await user.click(within(screen.getByText('Music plan e2e').closest('article')).getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Subscription deleted.')).toBeInTheDocument();
    bills.unmount();

    renderAt('/reports');
    expect(await screen.findByText('Transaction details')).toBeInTheDocument();
    expect(await screen.findByText(/records from/)).toBeInTheDocument();
  });
});
