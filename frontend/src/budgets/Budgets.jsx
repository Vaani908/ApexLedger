import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import FormInput from '../shared/FormInput.jsx';
import { categoryColor, money } from '../shared/format.js';
import Modal from '../shared/Modal.jsx';
import PageState from '../shared/PageState.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import { fetchBudgets, removeBudget, saveBudget } from './budgetsSlice.js';

const SEGMENTS = 12;

export function validateBudget(form) {
  const errors = {};
  if (!form.categoryId) errors.categoryId = 'Choose a category';
  const limit = Number(form.limit);
  if (form.limit === '' || !Number.isFinite(limit) || limit <= 0) errors.limit = 'Enter a limit greater than 0';
  return errors;
}

export default function Budgets() {
  const dispatch = useDispatch();
  const toast = useToast();
  const { items, report, categories, status, saving, error } = useSelector((s) => s.budgets);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    dispatch(fetchBudgets());
  }, [dispatch]);

  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const reportFor = (category) => report.find((r) => r.category === category);

  const openAdd = () => {
    setEditingId(null);
    setErrors({});
    setForm({ categoryId: '', limit: '' });
  };
  const openEdit = (budget) => {
    setEditingId(budget.id);
    setErrors({});
    setForm({ categoryId: String(budget.categoryId), limit: String(budget.monthlyLimit) });
  };

  const submit = async (event) => {
    event.preventDefault();
    const found = validateBudget(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const data = { categoryId: Number(form.categoryId), monthlyLimit: Number(form.limit) };
    const result = await dispatch(saveBudget({ id: editingId, data }));
    if (saveBudget.fulfilled.match(result)) {
      toast.success(editingId ? 'Budget updated' : 'Budget saved');
      setForm(null);
    } else toast.error(result.payload || 'Could not save the budget');
  };

  const confirmDelete = async () => {
    const result = await dispatch(removeBudget(deleting.id));
    if (removeBudget.fulfilled.match(result)) toast.success('Budget deleted');
    else toast.error(result.payload || 'Could not delete the budget');
    setDeleting(null);
  };

  const wait = PageState({ status, error, onRetry: () => dispatch(fetchBudgets()) });

  return (
    <section className="view active">
      <div className="view-head">
        <div>
          <div className="kicker">STAY AHEAD</div>
          <h1>Budgets</h1>
          <p>Monthly limits by category.</p>
        </div>
        <button type="button" className="btn btn-light" onClick={openAdd} disabled={status !== 'succeeded'}>
          + New budget
        </button>
      </div>

      {wait}
      {status === 'succeeded' &&
        (items.length === 0 ? (
          <div className="empty-state">
            <div className="et">No budgets set</div>
            <div className="es">Create a budget to track spending by category.</div>
          </div>
        ) : (
          <div className="budget-grid">
            {items.map((budget) => {
              const row = reportFor(budget.category);
              const spent = Number(row?.spent || 0);
              const limit = Number(budget.monthlyLimit);
              const pct = Math.min(100, Math.round((spent / limit) * 100));
              const on = Math.round((pct / 100) * SEGMENTS);
              const tone = pct >= 100 ? 'coral' : pct >= 75 ? '' : 'mint';
              return (
                <div className="card" key={budget.id}>
                  <div className="card-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="cat-dot" style={{ background: categoryColor(budget.category), width: 11, height: 11 }} />
                      <span className="card-title">{budget.category}</span>
                    </div>
                    <div className="txn-actions">
                      <button type="button" className="icon-btn" aria-label={`Edit ${budget.category} budget`} onClick={() => openEdit(budget)}>
                        &#9998;
                      </button>
                      <button type="button" className="icon-btn danger" aria-label={`Delete ${budget.category} budget`} onClick={() => setDeleting(budget)}>
                        &#10005;
                      </button>
                    </div>
                  </div>
                  <div className={`meter ${tone}`}>
                    {Array.from({ length: SEGMENTS }, (_, i) => (
                      <span key={i} className={i < on ? 'on' : ''} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 12.5, color: '#9aa39f' }}>
                    <span className="mono">{money(spent)} spent</span>
                    <span className="mono">{money(limit)} limit</span>
                  </div>
                  {spent >= limit ? (
                    <div style={{ fontSize: 11.5, color: '#d99b91', marginTop: 8 }}>Over budget by {money(spent - limit)}</div>
                  ) : (
                    <div style={{ fontSize: 11.5, color: '#6b716e', marginTop: 8 }}>
                      {money(limit - spent)} remaining{row?.status === 'WARNING' ? ' \u2014 close to the limit' : ''}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

      {form && (
        <Modal title={editingId ? 'Edit budget' : 'New budget'} onClose={() => setForm(null)}>
          <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
            <FormInput as="select" label="Category" value={form.categoryId} error={errors.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">Select category</option>
              {expenseCategories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.name}
                </option>
              ))}
            </FormInput>
            <FormInput label="Monthly limit (&#8377;)" type="number" min="0" step="0.01" placeholder="0.00" value={form.limit} error={errors.limit} onChange={(e) => setForm({ ...form, limit: e.target.value })} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-light" disabled={saving}>
                {saving ? 'Saving\u2026' : 'Save budget'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal title="Delete budget" onClose={() => setDeleting(null)}>
          <p>Delete the {deleting.category} budget?</p>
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
