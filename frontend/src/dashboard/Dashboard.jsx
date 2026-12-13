import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { fetchAlerts } from '../alerts/alertsSlice.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { fetchBudgets } from '../budgets/budgetsSlice.js';
import { fetchGoals } from '../goals/goalsSlice.js';
import FormInput from '../shared/FormInput.jsx';
import { categoryColor, money, showDate, thisMonth } from '../shared/format.js';
import Modal from '../shared/Modal.jsx';
import PageState from '../shared/PageState.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import { fetchTransactions } from '../transactions/transactionsSlice.js';
import { useExchangeRate } from './useExchangeRate.js';

const sum = (rows) => rows.reduce((total, t) => total + Number(t.amount), 0);
const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'GOOD MORNING' : hour < 18 ? 'GOOD AFTERNOON' : 'GOOD EVENING';
};

export function validateTransfer(form) {
  const errors = {};
  if (!form.from) errors.from = 'Choose the account to move money from';
  if (!form.to) errors.to = 'Choose the account to move money to';
  else if (form.from === form.to) errors.to = 'Choose a different account';
  const amount = Number(form.amount);
  if (form.amount === '' || !Number.isFinite(amount) || amount <= 0) errors.amount = 'Enter an amount greater than 0';
  return errors;
}

export default function Dashboard() {
  const dispatch = useDispatch();
  const toast = useToast();
  const { user } = useAuth();
  const { items, accounts, status, error } = useSelector((s) => s.transactions);
  const budgetCount = useSelector((s) => s.budgets.items.length);
  const goalCount = useSelector((s) => s.goals.items.length);
  const alerts = useSelector((s) => s.alerts.items);
  const exchange = useExchangeRate();
  const [usd, setUsd] = useState('100');
  const [transfer, setTransfer] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(fetchTransactions());
    dispatch(fetchBudgets());
    dispatch(fetchGoals());
    dispatch(fetchAlerts());
  }, [dispatch]);

  const view = useMemo(() => {
    const month = thisMonth();
    const monthRows = items.filter((t) => t.date.startsWith(month));
    const monthIncome = sum(monthRows.filter((t) => t.type === 'income'));
    const monthExpense = sum(monthRows.filter((t) => t.type === 'expense'));
    const net = monthIncome - monthExpense;
    const rate = monthIncome > 0 ? Math.max(0, Math.min(100, Math.round((net / monthIncome) * 100))) : 0;
    const byCategory = {};
    monthRows
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount);
      });
    return {
      balance: accounts.reduce((total, a) => total + Number(a.balance), 0),
      monthIncome,
      monthExpense,
      net,
      rate,
      ringColor: rate >= 40 ? '#b7d6bd' : rate >= 15 ? '#d8bd8a' : '#d99b91',
      allIncome: sum(items.filter((t) => t.type === 'income')),
      allExpense: sum(items.filter((t) => t.type === 'expense')),
      recent: [...items].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 6),
      bars: Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }, [items, accounts]);

  const submitTransfer = async (event) => {
    event.preventDefault();
    const found = validateTransfer(transfer);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api.transfer({ fromAccountId: Number(transfer.from), toAccountId: Number(transfer.to), amount: Number(transfer.amount) });
      toast.success('Transfer successful');
      setTransfer(null);
      dispatch(fetchTransactions());
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const converted = Number(usd) > 0 && exchange.rate ? money(Number(usd) * exchange.rate) : null;
  const wait = PageState({ status, error, onRetry: () => dispatch(fetchTransactions()) });
  if (wait) return <section className="view active">{wait}</section>;

  return (
    <section className="view active">
      <div className="view-head">
        <div>
          <div className="kicker">{greeting()}</div>
          <h1>Welcome back, {user?.firstName}</h1>
          <p>Here&apos;s where things stand this month.</p>
        </div>
      </div>

      <div className="card static dashboard-notifications" aria-labelledby="notificationsTitle" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <div>
            <div className="card-title" id="notificationsTitle">Notifications</div>
            <div className="card-sub">Budget alerts raised by the database</div>
          </div>
        </div>
        {alerts.length === 0 ? (
          <div className="card-sub">No alerts. You are within all your budgets.</div>
        ) : (
          alerts.slice(0, 4).map((a) => (
            <div className="txn-row" key={a.id}>
              <div className="txn-info">
                <div className="txn-cat">{a.message}</div>
                <div className="txn-meta">{showDate(a.createdAt)}</div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="row-2">
        <div className="hero-panel">
          <div className="hero-top">
            <div>
              <div className="hero-label">Total balance</div>
              <div className={`hero-num${view.balance < 0 ? ' neg' : ''}`}>{money(view.balance)}</div>
            </div>
            <div className="hero-quick">
              <Link className="btn btn-ghost" to="/transactions">+ Income</Link>
              <Link className="btn btn-ghost" to="/transactions">&minus; Expense</Link>
            </div>
          </div>
          <div className="split">
            <div>
              <div className="split-lbl">Income this month</div>
              <div className="split-num up mono">{money(view.monthIncome)}</div>
            </div>
            <div>
              <div className="split-lbl">Spent this month</div>
              <div className="split-num down mono">{money(view.monthExpense)}</div>
            </div>
            <div>
              <div className="split-lbl">Net this month</div>
              <div className={`split-num mono ${view.net >= 0 ? 'up' : 'down'}`}>{money(view.net)}</div>
            </div>
          </div>
        </div>

        <div className="card static">
          <div className="ring-wrap">
            <div className="ring-dyn" style={{ '--rp': view.rate, '--rc': view.ringColor }}>
              <span className="ring-num">{view.rate}%</span>
            </div>
            <div className="ring-lbl">of income kept<br />this month &mdash; your savings rate</div>
          </div>
          <hr className="divider" />
          <div className="card-sub" style={{ marginBottom: 6 }}>Active budgets</div>
          <div className="split-num mono" style={{ fontSize: 20 }}>{budgetCount}</div>
        </div>
      </div>

      <div className="stat-grid">
        <div className="card static stat-card stat-income">
          <div className="lbl">Income (all time)</div>
          <div className="num mono">{money(view.allIncome)}</div>
        </div>
        <div className="card static stat-card stat-expense">
          <div className="lbl">Expenses (all time)</div>
          <div className="num mono">{money(view.allExpense)}</div>
        </div>
        <div className="card static stat-card stat-goals">
          <div className="lbl">Savings goals</div>
          <div className="num mono">{goalCount}</div>
        </div>
        <div className="card static stat-card stat-count">
          <div className="lbl">Transactions logged</div>
          <div className="num mono">{items.length}</div>
        </div>
      </div>

      <div className="row-2">
        <div className="card static">
          <div className="card-head">
            <div>
              <div className="card-title">Recent transactions</div>
              <div className="card-sub">Your latest activity</div>
            </div>
            <Link className="btn btn-ghost" to="/transactions" style={{ padding: '8px 14px', fontSize: 12.5 }}>View all</Link>
          </div>
          {view.recent.length === 0 ? (
            <div className="empty-state">
              <div className="et">No transactions yet</div>
              <div className="es">Add your first transaction to see it here.</div>
            </div>
          ) : (
            view.recent.map((t) => (
              <div className="txn-row" key={t.id}>
                <span className="cat-dot" style={{ background: categoryColor(t.category) }} />
                <div className="txn-info">
                  <div className="txn-cat">{t.category}</div>
                  <div className="txn-meta">{t.note ? `${t.note} \u00b7 ` : ''}{showDate(t.date)}</div>
                </div>
                <div className={`txn-amt ${t.type} mono`}>{t.type === 'income' ? '+' : '\u2212'}{money(t.amount)}</div>
              </div>
            ))
          )}
        </div>

        <div className="card static">
          <div className="card-head">
            <div>
              <div className="card-title">Spending by category</div>
              <div className="card-sub">This month</div>
            </div>
          </div>
          {view.bars.length === 0 ? (
            <div className="empty-state">
              <div className="et">No spending yet</div>
              <div className="es">Categories will appear here once you log expenses.</div>
            </div>
          ) : (
            <>
              <div className="bars palette">
                {view.bars.map(([name, total]) => (
                  <div
                    key={name}
                    className="b"
                    title={`${name}: ${money(total)}`}
                    style={{ height: `${Math.max(6, Math.round((total / view.bars[0][1]) * 100))}%`, background: categoryColor(name) }}
                  />
                ))}
              </div>
              <div className="bars-labels">
                {view.bars.map(([name]) => (
                  <span key={name}>{name.split(' ')[0]}</span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="row-2" style={{ marginTop: 18 }}>
        <div className="card static">
          <div className="card-head">
            <div>
              <div className="card-title">Accounts</div>
              <div className="card-sub">Balances kept up to date by database triggers</div>
            </div>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '8px 14px', fontSize: 12.5 }}
              disabled={accounts.length < 2}
              onClick={() => {
                setErrors({});
                setTransfer({ from: String(accounts[0].account_id), to: '', amount: '' });
              }}
            >
              Transfer
            </button>
          </div>
          {accounts.map((a) => (
            <div className="txn-row" key={a.account_id}>
              <div className="txn-info">
                <div className="txn-cat">{a.account_name}</div>
                <div className="txn-meta">{a.account_type}</div>
              </div>
              <div className="txn-amt mono">{money(a.balance)}</div>
            </div>
          ))}
        </div>

        <div className="card static exchange-card" style={{ marginTop: 0 }}>
          <div className="card-head">
            <div>
              <div className="card-title">Currency exchange</div>
              <div className="card-sub">Live reference rate from USD</div>
            </div>
            <button type="button" className="btn btn-ghost" onClick={exchange.retry} disabled={exchange.status === 'loading'}>
              Retry
            </button>
          </div>
          <div role="status" aria-live="polite">
            {exchange.status === 'loading' && 'Loading exchange rate\u2026'}
            {exchange.status === 'error' && 'Exchange rate unavailable. Check your connection and retry.'}
            {exchange.status === 'ready' && `1 USD = ${exchange.rate.toFixed(2)} INR`}
          </div>
          {exchange.status === 'ready' && <div className="exchange-rate">Updated {exchange.updated}</div>}
          <div className="exchange-converter">
            <label htmlFor="exchangeAmount">Convert USD to INR</label>
            <input id="exchangeAmount" type="number" min="0.01" step="0.01" value={usd} onChange={(e) => setUsd(e.target.value)} />
            <output htmlFor="exchangeAmount" aria-live="polite">
              {Number(usd) > 0 ? converted || 'Conversion will appear when the rate loads.' : 'Enter an amount greater than zero.'}
            </output>
          </div>
          <small>Rates from open.er-api.com. Reference rates can differ from rates offered by banks.</small>
        </div>
      </div>

      {transfer && (
        <Modal title="Transfer between accounts" onClose={() => setTransfer(null)}>
          <form onSubmit={submitTransfer} noValidate style={{ display: 'grid', gap: 14 }}>
            <FormInput as="select" label="From" value={transfer.from} error={errors.from} onChange={(e) => setTransfer({ ...transfer, from: e.target.value })}>
              {accounts.map((a) => (
                <option key={a.account_id} value={a.account_id}>{a.account_name} ({money(a.balance)})</option>
              ))}
            </FormInput>
            <FormInput as="select" label="To" value={transfer.to} error={errors.to} onChange={(e) => setTransfer({ ...transfer, to: e.target.value })}>
              <option value="">Select account</option>
              {accounts.map((a) => (
                <option key={a.account_id} value={a.account_id}>{a.account_name}</option>
              ))}
            </FormInput>
            <FormInput label="Amount (&#8377;)" type="number" min="0" step="0.01" value={transfer.amount} error={errors.amount} onChange={(e) => setTransfer({ ...transfer, amount: e.target.value })} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setTransfer(null)}>Cancel</button>
              <button type="submit" className="btn btn-light" disabled={busy}>{busy ? 'Moving\u2026' : 'Transfer'}</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
