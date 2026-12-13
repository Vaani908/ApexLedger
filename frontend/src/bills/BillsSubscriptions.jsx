import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { money, showDate, today } from '../shared/format.js';
import { useDebounce, usePagination } from '../shared/hooks.js';
import { useToast } from '../shared/ToastContext.jsx';
import '../receipts/receipts.css';
import './bills.css';
import { fetchBillsData, flagOverdue, payBill, removeItem, saveItem } from './billsSlice.js';

const PAGE_SIZE = 8;
const BILL_CYCLES = ['Once', 'Weekly', 'Monthly', 'Yearly'];
const SUB_CYCLES = ['Weekly', 'Monthly', 'Yearly'];
const BILL_STATUS = ['Pending', 'Paid', 'Overdue'];
const SUB_STATUS = ['Active', 'Paused', 'Cancelled'];
const blank = (tab) =>
  tab === 'bills'
    ? { name: '', categoryId: '', amount: '', date: today(), cycle: 'Monthly' }
    : { name: '', categoryId: '', amount: '', date: today(), cycle: 'Monthly', status: 'Active' };

export function validateItem(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Enter a name.';
  if (!form.categoryId) errors.categoryId = 'Choose a category.';
  const amount = Number(form.amount);
  if (form.amount === '' || !Number.isFinite(amount) || amount <= 0) errors.amount = 'Enter an amount greater than zero.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date || '')) errors.date = 'Choose a valid date.';
  return errors;
}

const monthlyCost = (sub) => {
  const price = Number(sub.price);
  return sub.cycle === 'Weekly' ? (price * 52) / 12 : sub.cycle === 'Yearly' ? price / 12 : price;
};

function Field({ id, label, error, children }) {
  return (
    <div className="rv-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <small className="rv-error">{error}</small>}
    </div>
  );
}
const Status = ({ children, tone }) => <span className={`bm-status ${tone || ''}`}>{children}</span>;
const tone = (status) => (['Paid', 'Active'].includes(status) ? 'good' : ['Overdue', 'Cancelled'].includes(status) ? 'bad' : 'soon');

export default function BillsSubscriptions({ user }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const { bills, subscriptions, categories, accounts, status, saving, error } = useSelector((s) => s.bills);
  const [tab, setTab] = useState('bills');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState('date');
  const [modal, setModal] = useState(null); 
  const [form, setForm] = useState(blank('bills'));
  const [errors, setErrors] = useState({});
  const [accountId, setAccountId] = useState('');
  const debounced = useDebounce(search, 300);

  useEffect(() => {
    dispatch(fetchBillsData());
  }, [dispatch]);

  const rows = tab === 'bills' ? bills : subscriptions;
  const amountOf = (row) => Number(tab === 'bills' ? row.amount : row.price);
  const dateOf = (row) => (tab === 'bills' ? row.dueDate : row.renewalDate);
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const filtered = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    const list = rows
      .filter((r) => !q || r.name.toLowerCase().includes(q))
      .filter((r) => !category || r.category === category)
      .filter((r) => !statusFilter || r.status === statusFilter);
    const by = {
      date: (a, b) => String(dateOf(a)).localeCompare(String(dateOf(b))),
      amount: (a, b) => amountOf(b) - amountOf(a),
      name: (a, b) => a.name.localeCompare(b.name),
    }[sort];
    return [...list].sort(by);
  }, [rows, debounced, category, statusFilter, sort, tab]);

  const { page, pages, slice: shown, setPage } = usePagination(filtered, PAGE_SIZE);
  useEffect(() => setPage(1), [tab, debounced, category, statusFilter, sort, setPage]);

  const summary = useMemo(() => {
    const week = new Date();
    week.setDate(week.getDate() + 7);
    const limit = `${week.getFullYear()}-${String(week.getMonth() + 1).padStart(2, '0')}-${String(week.getDate()).padStart(2, '0')}`;
    const active = subscriptions.filter((s) => s.status === 'Active');
    return {
      unpaid: bills.filter((b) => b.status !== 'Paid').length,
      overdue: bills.filter((b) => b.status === 'Overdue').length,
      active: active.length,
      monthly: active.reduce((t, s) => t + monthlyCost(s), 0),
      soon:
        bills.filter((b) => b.status !== 'Paid' && b.dueDate >= today() && b.dueDate <= limit).length +
        active.filter((s) => s.renewalDate >= today() && s.renewalDate <= limit).length,
    };
  }, [bills, subscriptions]);

  const clearFilters = () => {
    setSearch('');
    setCategory('');
    setStatusFilter('');
    setSort('date');
  };
  const switchTab = (next) => {
    setTab(next);
    clearFilters();
  };

  const openForm = (item) => {
    setErrors({});
    if (!item) setForm(blank(tab));
    else
      setForm({
        id: item.id,
        name: item.name,
        categoryId: String(categories.find((c) => c.name === item.category)?.category_id || ''),
        amount: String(tab === 'bills' ? item.amount : item.price),
        date: String(dateOf(item)).slice(0, 10),
        cycle: tab === 'bills' ? item.frequency : item.cycle,
        status: item.status,
      });
    setModal({ type: 'form' });
  };

  const finish = (result, okMessage) => {
    if (result.error) toast.error(result.payload || 'Something went wrong');
    else {
      toast.success(okMessage);
      setModal(null);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const found = validateItem(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const data =
      tab === 'bills'
        ? { name: form.name.trim(), categoryId: Number(form.categoryId), amount: Number(form.amount), dueDate: form.date, frequency: form.cycle }
        : { name: form.name.trim(), categoryId: Number(form.categoryId), price: Number(form.amount), renewalDate: form.date, cycle: form.cycle, status: form.status || 'Active' };
    finish(await dispatch(saveItem({ kind: tab, id: form.id, data })), form.id ? 'Changes saved.' : `${tab === 'bills' ? 'Bill' : 'Subscription'} added.`);
  };

  const changeStatus = async (sub, next) => {
    const data = { name: sub.name, categoryId: categories.find((c) => c.name === sub.category)?.category_id, price: Number(sub.price), cycle: sub.cycle, renewalDate: sub.renewalDate, status: next };
    const result = await dispatch(saveItem({ kind: 'subscriptions', id: sub.id, data }));
    if (result.error) toast.error(result.payload);
    else toast.success(`Subscription ${next.toLowerCase()}.`);
  };

  const submitPay = async (event) => {
    event.preventDefault();
    finish(await dispatch(payBill({ id: modal.item.id, accountId: Number(accountId) })), 'Bill paid. An expense was added to Transactions.');
  };

  const confirmDelete = async () =>
    finish(await dispatch(removeItem({ kind: tab, id: modal.item.id })), `${tab === 'bills' ? 'Bill' : 'Subscription'} deleted.`);

  const markOverdue = async () => {
    const result = await dispatch(flagOverdue());
    if (result.error) toast.error(result.payload);
    else toast.success(`${Object.values(result.payload.result || {})[0] ?? 0} bill(s) marked overdue.`);
  };

  const statuses = tab === 'bills' ? BILL_STATUS : SUB_STATUS;
  const noun = tab === 'bills' ? 'bill' : 'subscription';

  return (
    <main className="rv-page bm-page">
      <div className="rv-shell">
        <header className="rv-top">
          <Link className="rv-brand" to="/dashboard"><span className="rv-mark" />ApexLedger</Link>
          <nav aria-label="Main navigation">
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/receipts">Receipt Vault</Link>
            <span aria-current="page">Bills &amp; Subscriptions</span>
            <Link to="/financial-news">Financial News</Link>
            <Link to="/reports">Reports</Link>
          </nav>
          <div className="rv-user">{user?.firstName || user?.email || 'Your account'}</div>
        </header>

        <section className="rv-heading">
          <div>
            <div className="rv-kicker">RECURRING FINANCES</div>
            <h1>Bills &amp; Subscriptions</h1>
            <p>Keep upcoming payments and renewals organized.</p>
          </div>
        </section>

        {status === 'failed' && (
          <div className="bm-error-banner" role="alert">
            {error} <button className="rv-reset" onClick={() => dispatch(fetchBillsData())}>Try again</button>
          </div>
        )}
        {status === 'loading' && <div className="rv-count">Loading&hellip;</div>}

        {status === 'succeeded' && (
          <>
            <section className="bm-summary" aria-label="Payment summary">
              <article className="bm-summary-card"><span>Total bills</span><strong>{bills.length}</strong><small>All frequencies</small></article>
              <article className="bm-summary-card"><span>Unpaid bills</span><strong>{summary.unpaid}</strong><small>{summary.overdue} overdue</small></article>
              <article className="bm-summary-card"><span>Active subscriptions</span><strong>{summary.active}</strong><small>Paused and cancelled excluded</small></article>
              <article className="bm-summary-card bm-cost"><span>Estimated monthly cost</span><strong>{money(summary.monthly)}</strong><small>Yearly: {money(summary.monthly * 12)}</small></article>
              <article className="bm-summary-card"><span>Due or renewing in 7 days</span><strong>{summary.soon}</strong><small>Upcoming unpaid bills and active renewals</small></article>
            </section>

            <section className="bm-panel">
              <div className="bm-tabs" role="tablist" aria-label="Manage bills or subscriptions">
                <button role="tab" aria-selected={tab === 'bills'} className={tab === 'bills' ? 'selected' : ''} onClick={() => switchTab('bills')}>Bills <span>{bills.length}</span></button>
                <button role="tab" aria-selected={tab === 'subscriptions'} className={tab === 'subscriptions' ? 'selected' : ''} onClick={() => switchTab('subscriptions')}>Subscriptions <span>{subscriptions.length}</span></button>
              </div>

              <div className="bm-toolbar">
                <label className="rv-search"><span aria-hidden="true">&#8981;</span><input aria-label={`Search ${tab}`} placeholder={`Search ${tab} by name`} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
                <label className="sr-only" htmlFor="bm-category">Filter category</label>
                <select id="bm-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  {[...new Set(rows.map((r) => r.category))].map((c) => <option key={c}>{c}</option>)}
                </select>
                <label className="sr-only" htmlFor="bm-status">Filter status</label>
                <select id="bm-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">All statuses</option>
                  {statuses.map((s) => <option key={s}>{s}</option>)}
                </select>
                <label className="sr-only" htmlFor="bm-sort">Sort items</label>
                <select id="bm-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="date">{tab === 'bills' ? 'Due date' : 'Renewal date'}</option>
                  <option value="amount">Amount: high to low</option>
                  <option value="name">Name: A to Z</option>
                </select>
                <button className="rv-reset" onClick={clearFilters}>Reset</button>
                {tab === 'bills' && <button className="rv-reset" onClick={markOverdue} disabled={saving}>Flag overdue</button>}
                <button className="rv-primary bm-add" onClick={() => openForm(null)}>+ Add {noun}</button>
              </div>

              <div className="rv-count" aria-live="polite">{filtered.length} matching {tab}</div>

              {shown.length ? (
                <div className="bm-grid">
                  {shown.map((item) => (
                    <article className="bm-card" key={item.id}>
                      <div className="bm-card-top">
                        <div>
                          <div className="bm-category">{item.category} &middot; {tab === 'bills' ? item.frequency : item.cycle}</div>
                          <h2>{item.name}</h2>
                        </div>
                        <div className="bm-badges"><Status tone={tone(item.status)}>{item.status}</Status></div>
                      </div>
                      <div className="bm-card-info"><span>{tab === 'bills' ? 'Due date' : 'Next renewal'}</span><strong>{showDate(dateOf(item))}</strong></div>
                      <div className="bm-card-amount">{money(amountOf(item))}</div>
                      <div className="bm-actions">
                        <button onClick={() => openForm(item)}>Edit</button>
                        {tab === 'bills' && item.status !== 'Paid' && (
                          <button onClick={() => { setAccountId(String(accounts[0]?.account_id || '')); setModal({ type: 'pay', item }); }}>Pay</button>
                        )}
                        {tab === 'subscriptions' && item.status === 'Active' && <button onClick={() => changeStatus(item, 'Paused')}>Pause</button>}
                        {tab === 'subscriptions' && item.status === 'Paused' && <button onClick={() => changeStatus(item, 'Active')}>Resume</button>}
                        {tab === 'subscriptions' && item.status !== 'Cancelled' && <button onClick={() => changeStatus(item, 'Cancelled')}>Cancel</button>}
                        <button className="danger" onClick={() => setModal({ type: 'delete', item })}>Delete</button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rv-empty">
                  <h2>{rows.length ? 'No items match these filters' : `No ${tab} added yet`}</h2>
                  <p>{rows.length ? 'Try another search or reset the filters.' : `Add a ${noun} to start tracking it.`}</p>
                </div>
              )}

              {filtered.length > PAGE_SIZE && (
                <div className="rv-pagination">
                  <span>Showing {(page - 1) * PAGE_SIZE + 1}&ndash;{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
                  <div>
                    <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                    <span>Page {page} of {pages}</span>
                    <button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {modal && (
        <div className="rv-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <section className="rv-modal bm-modal" role="dialog" aria-modal="true" aria-labelledby="bm-modal-title">
            <div className="rv-modal-head">
              <div>
                <div className="rv-kicker">{noun.toUpperCase()}</div>
                <h2 id="bm-modal-title">
                  {modal.type === 'form' ? (form.id ? `Edit ${noun}` : `Add ${noun}`) : modal.type === 'pay' ? 'Pay bill' : `Delete ${noun}`}
                </h2>
              </div>
              <button className="rv-close" onClick={() => setModal(null)} aria-label="Close dialog">&times;</button>
            </div>

            {modal.type === 'form' && (
              <form onSubmit={submit} noValidate>
                <Field id="bm-name" label={tab === 'bills' ? 'Bill name' : 'Service name'} error={errors.name}>
                  <input id="bm-name" maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </Field>
                <div className="rv-form-grid">
                  <Field id="bm-category-form" label="Category" error={errors.categoryId}>
                    <select id="bm-category-form" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                      <option value="">Choose a category</option>
                      {expenseCategories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                    </select>
                  </Field>
                  <Field id="bm-amount" label="Amount (&#8377;)" error={errors.amount}>
                    <input id="bm-amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                  </Field>
                </div>
                <div className="rv-form-grid">
                  <Field id="bm-date" label={tab === 'bills' ? 'Due date' : 'Next renewal date'} error={errors.date}>
                    <input id="bm-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                  </Field>
                  <Field id="bm-cycle" label={tab === 'bills' ? 'Frequency' : 'Billing cycle'}>
                    <select id="bm-cycle" value={form.cycle} onChange={(e) => setForm({ ...form, cycle: e.target.value })}>
                      {(tab === 'bills' ? BILL_CYCLES : SUB_CYCLES).map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </Field>
                </div>
                <div className="rv-modal-actions">
                  <button type="button" className="rv-secondary" onClick={() => setModal(null)}>Cancel</button>
                  <button className="rv-primary" type="submit" disabled={saving}>{form.id ? 'Save changes' : 'Save item'}</button>
                </div>
              </form>
            )}

            {modal.type === 'pay' && (
              <form onSubmit={submitPay}>
                <div className="bm-payment-hint">
                  Paying {modal.item.name} ({money(modal.item.amount)}) adds an expense to Transactions and lowers the account balance. If the balance is too low, the payment is cancelled.
                </div>
                <Field id="bm-account" label="Pay from account">
                  <select id="bm-account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    {accounts.map((a) => <option key={a.account_id} value={a.account_id}>{a.account_name} ({money(a.balance)})</option>)}
                  </select>
                </Field>
                <div className="rv-modal-actions">
                  <button type="button" className="rv-secondary" onClick={() => setModal(null)}>Cancel</button>
                  <button className="rv-primary" type="submit" disabled={saving || !accountId}>Pay now</button>
                </div>
              </form>
            )}

            {modal.type === 'delete' && (
              <>
                <p className="bm-view-notes">Delete &ldquo;{modal.item.name}&rdquo;?</p>
                <div className="rv-modal-actions">
                  <button type="button" className="rv-secondary" onClick={() => setModal(null)}>Cancel</button>
                  <button className="rv-primary" onClick={confirmDelete} disabled={saving}>Delete</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
