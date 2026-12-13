import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import FormInput from '../shared/FormInput.jsx';
import { useDebounce, usePagination } from '../shared/hooks.js';
import Modal from '../shared/Modal.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import { fetchTransactions, removeTransaction, saveTransaction } from './transactionsSlice.js';
import { validateTransaction } from './validate.js';

const PAGE_SIZE = 8;
const money = (n) =>
  Number(n).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => toISO(new Date());
const showDate = (value) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const blankForm = () => ({ type: 'expense', categoryId: '', accountId: '', amount: '', date: today(), note: '' });

const SORTERS = {
  'date-desc': (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
  'date-asc': (a, b) => a.date.localeCompare(b.date) || a.id - b.id,
  'amount-desc': (a, b) => b.amount - a.amount,
  'amount-asc': (a, b) => a.amount - b.amount,
};

const Row = memo(function Row({ txn, onEdit, onDelete }) {
  const sign = txn.type === 'income' ? '+' : '\u2212';
  return (
    <tr>
      <td>
        <span className="cat-pill">{txn.category}</span>
      </td>
      <td style={{ color: '#9aa39f' }}>{txn.note || '\u2014'}</td>
      <td style={{ color: '#9aa39f' }}>{showDate(txn.date)}</td>
      <td style={{ color: '#9aa39f' }}>{txn.account}</td>
      <td style={{ textAlign: 'right' }} className={`txn-amt ${txn.type} mono`}>
        {sign}
        {money(txn.amount)}
      </td>
      <td>
        <div className="txn-actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="icon-btn" aria-label={`Edit ${txn.category}`} onClick={() => onEdit(txn)}>
            &#9998;
          </button>
          <button
            type="button"
            className="icon-btn danger"
            aria-label={`Delete ${txn.category}`}
            onClick={() => onDelete(txn)}
          >
            &#10005;
          </button>
        </div>
      </td>
    </tr>
  );
});

export default function Transactions() {
  const dispatch = useDispatch();
  const toast = useToast();
  const { items, categories, accounts, status, saving, error } = useSelector((s) => s.transactions);

  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [sort, setSort] = useState('date-desc');
  const debouncedSearch = useDebounce(search, 300);

  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    dispatch(fetchTransactions());
  }, [dispatch]);

  const filtered = useMemo(() => {
    const now = new Date();
    let from = null;
    if (dateRange === 'this-month') from = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    if (dateRange === 'last-30') {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 29);
      from = toISO(cutoff);
    }
    const q = debouncedSearch.trim().toLowerCase();
    return items
      .filter((t) => typeFilter === 'all' || t.type === typeFilter)
      .filter((t) => category === 'all' || t.category === category)
      .filter((t) => !from || t.date >= from)
      .filter(
        (t) =>
          !q ||
          t.category.toLowerCase().includes(q) ||
          (t.note || '').toLowerCase().includes(q) ||
          (t.account || '').toLowerCase().includes(q),
      )
      .sort(SORTERS[sort]);
  }, [items, typeFilter, category, dateRange, debouncedSearch, sort]);

  const { page, pages, slice, setPage } = usePagination(filtered, PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, category, dateRange, debouncedSearch, sort, setPage]);

  const resetFilters = () => {
    setTypeFilter('all');
    setSearch('');
    setCategory('all');
    setDateRange('all');
    setSort('date-desc');
  };

  const openAdd = () => {
    setEditingId(null);
    setErrors({});
    setForm({ ...blankForm(), accountId: accounts[0] ? String(accounts[0].account_id) : '' });
  };

  const openEdit = useCallback((txn) => {
    setEditingId(txn.id);
    setErrors({});
    setForm({
      type: txn.type,
      categoryId: String(txn.categoryId),
      accountId: String(txn.accountId),
      amount: String(txn.amount),
      date: txn.date,
      note: txn.note || '',
    });
  }, []);

  const askDelete = useCallback((txn) => setDeleting(txn), []);

  const change = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));
  const changeType = (type) => setForm((f) => ({ ...f, type, categoryId: '' }));

  const submit = async (event) => {
    event.preventDefault();
    const found = validateTransaction(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const data = {
      accountId: Number(form.accountId),
      categoryId: Number(form.categoryId),
      amount: Number(form.amount),
      date: form.date,
      note: form.note.trim(),
    };
    const result = await dispatch(saveTransaction({ id: editingId, data }));
    if (saveTransaction.fulfilled.match(result)) {
      toast.success(editingId ? 'Transaction updated' : 'Transaction added');
      setForm(null);
    } else {
      toast.error(result.payload || 'Could not save the transaction');
    }
  };

  const confirmDelete = async () => {
    const result = await dispatch(removeTransaction(deleting.id));
    if (removeTransaction.fulfilled.match(result)) toast.success('Transaction deleted');
    else toast.error(result.payload || 'Could not delete the transaction');
    setDeleting(null);
  };

  const categoryOptions = categories.filter((c) => !form || c.type === form.type);
  const startAt = (page - 1) * PAGE_SIZE;

  return (
    <section className="view active">
      <div className="view-head">
        <div>
          <div className="kicker">EVERY RUPEE</div>
          <h1>Transactions</h1>
          <p>Search, filter, and manage your activity.</p>
        </div>
        <button type="button" className="btn btn-light" onClick={openAdd} disabled={status !== 'succeeded'}>
          + Add transaction
        </button>
      </div>

      <div className="filters-bar">
        <div className="tabseg" role="group" aria-label="Type filter">
          {['all', 'income', 'expense'].map((value) => (
            <button
              key={value}
              type="button"
              className={typeFilter === value ? 'active' : ''}
              onClick={() => setTypeFilter(value)}
            >
              {value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>
        <div className="searchbar">
          <span>&#8981;</span>
          <input
            type="text"
            placeholder="Search notes or categories&hellip;"
            aria-label="Search transactions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.category_id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Filter by date range" value={dateRange} onChange={(e) => setDateRange(e.target.value)}>
          <option value="all">Any date</option>
          <option value="this-month">This month</option>
          <option value="last-30">Last 30 days</option>
        </select>
        <select aria-label="Sort transactions" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="date-desc">Newest first</option>
          <option value="date-asc">Oldest first</option>
          <option value="amount-desc">Amount: high to low</option>
          <option value="amount-asc">Amount: low to high</option>
        </select>
        <button type="button" className="btn btn-ghost reset-filters" onClick={resetFilters}>
          Reset filters
        </button>
      </div>

      {status === 'loading' && <div className="txn-result-count">Loading transactions&hellip;</div>}

      {status === 'failed' && (
        <div className="card static" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-ghost" onClick={() => dispatch(fetchTransactions())}>
            Try again
          </button>
        </div>
      )}

      {status === 'succeeded' && (
        <>
          <div className="txn-result-count" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'matching transaction' : 'matching transactions'}
          </div>
          <div className="card static table-wrap">
            {filtered.length === 0 ? (
              <div className="empty-state">
                <div className="et">No transactions found</div>
                <div className="es">Try adjusting your filters, or add a new one.</div>
              </div>
            ) : (
              <>
                <table>
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Note</th>
                      <th>Date</th>
                      <th>Account</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {slice.map((txn) => (
                      <Row key={txn.id} txn={txn} onEdit={openEdit} onDelete={askDelete} />
                    ))}
                  </tbody>
                </table>
                <div className="txn-pagination" aria-label="Transaction pages">
                  <span>
                    Showing {startAt + 1}&ndash;{Math.min(startAt + PAGE_SIZE, filtered.length)} of {filtered.length}
                  </span>
                  <div>
                    <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                      Previous
                    </button>
                    <span>
                      Page {page} of {pages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={page >= pages}
                      onClick={() => setPage(page + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {form && (
        <Modal title={editingId ? 'Edit transaction' : 'Add transaction'} onClose={() => setForm(null)}>
          <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
            <div className="tabseg" role="group" aria-label="Transaction type">
              {['expense', 'income'].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={form.type === value ? 'active' : ''}
                  onClick={() => changeType(value)}
                >
                  {value[0].toUpperCase() + value.slice(1)}
                </button>
              ))}
            </div>
            <FormInput as="select" label="Category" value={form.categoryId} onChange={change('categoryId')} error={errors.categoryId}>
              <option value="">Select category</option>
              {categoryOptions.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.name}
                </option>
              ))}
            </FormInput>
            <FormInput label="Amount (&#8377;)" type="number" min="0" step="0.01" placeholder="0.00" value={form.amount} onChange={change('amount')} error={errors.amount} />
            <FormInput label="Date" type="date" value={form.date} onChange={change('date')} error={errors.date} />
            <FormInput as="select" label="Account" value={form.accountId} onChange={change('accountId')} error={errors.accountId}>
              <option value="">Select account</option>
              {accounts.map((a) => (
                <option key={a.account_id} value={a.account_id}>
                  {a.account_name} ({money(a.balance)})
                </option>
              ))}
            </FormInput>
            <FormInput label="Note" type="text" placeholder="What was this for?" value={form.note} onChange={change('note')} error={errors.note} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-light" disabled={saving}>
                {saving ? 'Saving\u2026' : 'Save transaction'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal title="Delete transaction" onClose={() => setDeleting(null)}>
          <p>
            Delete {deleting.category} of {money(deleting.amount)}? The account balance will be corrected automatically.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-light" disabled={saving} onClick={confirmDelete}>
              Delete
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
