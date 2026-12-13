import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import FormInput from '../shared/FormInput.jsx';
import { money, showDate, today } from '../shared/format.js';
import Modal from '../shared/Modal.jsx';
import PageState from '../shared/PageState.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import { addFunds, addGoal, fetchGoals, removeGoal } from './goalsSlice.js';

export function validateGoal(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Enter a goal name';
  else if (form.name.trim().length > 100) errors.name = 'Name can be at most 100 characters';
  const target = Number(form.target);
  if (form.target === '' || !Number.isFinite(target) || target <= 0) errors.target = 'Enter a target greater than 0';
  const current = Number(form.current || 0);
  if (!Number.isFinite(current) || current < 0) errors.current = 'Saved amount cannot be negative';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.deadline || '') || form.deadline <= today()) {
    errors.deadline = 'Choose a date after today';
  }
  return errors;
}

function paceText(goal) {
  if (Number(goal.current) >= Number(goal.target)) return 'Goal reached';
  const days = Number(goal.daysLeft);
  if (days < 0) return 'Add some savings to see an estimate';
  return `About ${days} day${days === 1 ? '' : 's'} to go at your pace`;
}

export default function Goals() {
  const dispatch = useDispatch();
  const toast = useToast();
  const { items, status, saving, error } = useSelector((s) => s.goals);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [funding, setFunding] = useState(null); 
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    dispatch(fetchGoals());
  }, [dispatch]);

  const submit = async (event) => {
    event.preventDefault();
    const found = validateGoal(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const data = {
      name: form.name.trim(),
      target: Number(form.target),
      current: Number(form.current || 0),
      deadline: form.deadline,
    };
    const result = await dispatch(addGoal(data));
    if (addGoal.fulfilled.match(result)) {
      toast.success('Goal created');
      setForm(null);
    } else toast.error(result.payload || 'Could not create the goal');
  };

  const submitFunds = async (event) => {
    event.preventDefault();
    const amount = Number(funding.amount);
    if (funding.amount === '' || !Number.isFinite(amount) || amount <= 0) {
      setFunding({ ...funding, error: 'Enter an amount greater than 0' });
      return;
    }
    const total = Number(funding.goal.current) + amount;
    const result = await dispatch(addFunds({ id: funding.goal.id, total }));
    if (addFunds.fulfilled.match(result)) {
      toast.success('Funds added');
      setFunding(null);
    } else toast.error(result.payload || 'Could not add funds');
  };

  const confirmDelete = async () => {
    const result = await dispatch(removeGoal(deleting.id));
    if (removeGoal.fulfilled.match(result)) toast.success('Goal deleted');
    else toast.error(result.payload || 'Could not delete the goal');
    setDeleting(null);
  };

  const wait = PageState({ status, error, onRetry: () => dispatch(fetchGoals()) });

  return (
    <section className="view active">
      <div className="view-head">
        <div>
          <div className="kicker">WHAT MATTERS</div>
          <h1>Goals</h1>
          <p>Save toward something real, with a completion date.</p>
        </div>
        <button
          type="button"
          className="btn btn-light"
          disabled={status !== 'succeeded'}
          onClick={() => {
            setErrors({});
            setForm({ name: '', target: '', current: '', deadline: '' });
          }}
        >
          + New goal
        </button>
      </div>

      {wait}
      {status === 'succeeded' &&
        (items.length === 0 ? (
          <div className="empty-state">
            <div className="et">No goals yet</div>
            <div className="es">Create a savings goal to start tracking progress.</div>
          </div>
        ) : (
          <div className="goal-grid">
            {items.map((goal) => {
              const pct = Math.min(100, Math.round((Number(goal.current) / Number(goal.target)) * 100));
              return (
                <div className="card" key={goal.id}>
                  <div className="ring-wrap">
                    <div className="ring-dyn" style={{ '--rp': pct, '--rc': '#d8bd8a', width: 76, height: 76 }}>
                      <span className="ring-num" style={{ fontSize: 14 }}>
                        {pct}%
                      </span>
                    </div>
                    <div>
                      <div className="card-title">{goal.name}</div>
                      <div className="card-sub">Target: {showDate(goal.deadline)}</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 16, fontSize: 13, color: '#9aa39f' }}>
                    <b className="mono" style={{ color: '#edf1ee' }}>
                      {money(goal.current)}
                    </b>{' '}
                    of {money(goal.target)}
                  </div>
                  <div style={{ marginTop: 6, fontSize: 12, color: '#6b716e' }}>{paceText(goal)}</div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ flex: 1, justifyContent: 'center', padding: 9, fontSize: 12.5 }}
                      onClick={() => setFunding({ goal, amount: '', error: '' })}
                    >
                      Add funds
                    </button>
                    <button type="button" className="icon-btn danger" aria-label={`Delete ${goal.name}`} onClick={() => setDeleting(goal)}>
                      &#10005;
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {form && (
        <Modal title="New goal" onClose={() => setForm(null)}>
          <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
            <FormInput label="Goal name" type="text" placeholder="e.g. New laptop" value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <FormInput label="Target amount (&#8377;)" type="number" min="0" step="0.01" value={form.target} error={errors.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
            <FormInput label="Already saved (&#8377;)" type="number" min="0" step="0.01" placeholder="0.00" value={form.current} error={errors.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
            <FormInput label="Target date" type="date" value={form.deadline} error={errors.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-light" disabled={saving}>
                {saving ? 'Saving\u2026' : 'Create goal'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {funding && (
        <Modal title={`Add funds to ${funding.goal.name}`} onClose={() => setFunding(null)}>
          <form onSubmit={submitFunds} noValidate style={{ display: 'grid', gap: 14 }}>
            <FormInput label="Amount (&#8377;)" type="number" min="0" step="0.01" value={funding.amount} error={funding.error} onChange={(e) => setFunding({ ...funding, amount: e.target.value, error: '' })} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setFunding(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-light" disabled={saving}>
                Add funds
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal title="Delete goal" onClose={() => setDeleting(null)}>
          <p>Delete the goal &ldquo;{deleting.name}&rdquo;?</p>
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
