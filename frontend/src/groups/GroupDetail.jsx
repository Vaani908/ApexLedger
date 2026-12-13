import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import FormInput from '../shared/FormInput.jsx';
import { money, showDate, today } from '../shared/format.js';
import Modal from '../shared/Modal.jsx';
import PageState from '../shared/PageState.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import {
  addGroupExpense,
  addMember,
  deleteGroup,
  fetchGroup,
  settleUp,
} from './groupsSlice.js';

const actions = { display: 'flex', gap: 10, justifyContent: 'flex-end' };

export function validateExpense(form) {
  const errors = {};
  if (!form.description.trim()) errors.description = 'Enter a description';
  const amount = Number(form.amount);
  if (form.amount === '' || !Number.isFinite(amount) || amount <= 0) errors.amount = 'Enter an amount greater than 0';
  if (!form.paidBy) errors.paidBy = 'Choose who paid';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date || '')) errors.date = 'Choose a valid date';
  if (form.participants.length === 0) errors.participants = 'Choose at least one person to split with';
  return errors;
}

export function validateSettle(form) {
  const errors = {};
  if (!form.fromUser) errors.fromUser = 'Choose who is paying';
  if (!form.toUser) errors.toUser = 'Choose who is receiving';
  else if (form.fromUser === form.toUser) errors.toUser = 'Choose a different person';
  const amount = Number(form.amount);
  if (form.amount === '' || !Number.isFinite(amount) || amount <= 0) errors.amount = 'Enter an amount greater than 0';
  return errors;
}

export default function GroupDetail() {
  const { id } = useParams(); 
  const navigate = useNavigate();
  const groupId = Number(id);
  const dispatch = useDispatch();
  const toast = useToast();
  const { user } = useAuth();
  const { detail, detailStatus, saving, error } = useSelector((s) => s.groups);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
 const deleteGroupHandler = async () => {
  const confirmed = window.confirm(
    'Are you sure you want to delete this group? All members, expenses, and settlements will also be deleted.'
  );

  if (!confirmed) return;

  const result = await dispatch(deleteGroup(groupId));

  if (result.error) {
    toast.error(result.payload || 'Unable to delete group');
  } else {
    toast.success('Group deleted successfully');
    navigate('/groups');
  }
};

  useEffect(() => {
    dispatch(fetchGroup(groupId));
  }, [dispatch, groupId]);

  const wait = PageState({ status: detailStatus, error, onRetry: () => dispatch(fetchGroup(groupId)) });
  const members = detail?.members || [];

  const open = (kind) => {
    setErrors({});
    if (kind === 'member') setForm({ email: '' });
    if (kind === 'expense') {
      const me = members.find((m) => m.id === user?.id);
      setForm({
        description: '',
        amount: '',
        paidBy: String((me || members[0])?.id || ''),
        date: today(),
        participants: members.map((m) => m.id),
      });
    }
    if (kind === 'settle') {
      const owes = [...detail.balances].filter((b) => Number(b.netBalance) < 0).sort((a, b) => a.netBalance - b.netBalance)[0];
      const gets = [...detail.balances].filter((b) => Number(b.netBalance) > 0).sort((a, b) => b.netBalance - a.netBalance)[0];
      setForm({
        fromUser: owes ? String(owes.userId) : '',
        toUser: gets ? String(gets.userId) : '',
        amount: owes && gets ? String(Math.min(Math.abs(owes.netBalance), gets.netBalance)) : '',
      });
    }
    setModal(kind);
  };

  const run = async (thunk, okMessage) => {
    const result = await dispatch(thunk);
    if (result.error) toast.error(result.payload || 'Something went wrong');
    else {
      toast.success(okMessage);
      setModal(null);
    }
  };

  const submitMember = (event) => {
    event.preventDefault();
    const email = form.email.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErrors({ email: 'Enter a valid email address' });
    return run(addMember({ id: groupId, email }), 'Member added');
  };

  const submitExpense = (event) => {
    event.preventDefault();
    const found = validateExpense(form);
    setErrors(found);
    if (Object.keys(found).length) return undefined;
    const data = {
      description: form.description.trim(),
      amount: Number(form.amount),
      paidBy: Number(form.paidBy),
      date: form.date,
      participants: form.participants,
    };
    return run(addGroupExpense({ id: groupId, data }), 'Expense split');
  };

  const submitSettle = (event) => {
    event.preventDefault();
    const found = validateSettle(form);
    setErrors(found);
    if (Object.keys(found).length) return undefined;
    const data = { fromUser: Number(form.fromUser), toUser: Number(form.toUser), amount: Number(form.amount) };
    return run(settleUp({ id: groupId, data }), 'Settlement recorded');
  };

  const toggleParticipant = (memberId) =>
    setForm((f) => ({
      ...f,
      participants: f.participants.includes(memberId) ? f.participants.filter((p) => p !== memberId) : [...f.participants, memberId],
    }));

  const memberOptions = members.map((m) => (
    <option key={m.id} value={m.id}>
      {m.name}
    </option>
  ));

  return (
    <section className="view active">
      <div className="view-head">
        <div>
          <div className="kicker">
            <Link to="/groups" style={{ color: 'inherit' }}>
              &larr; ALL GROUPS
            </Link>
          </div>
          <h1>{detail?.group.name || 'Group'}</h1>
          <p>{detail ? `${members.length} members` : ''}</p>
        </div>
        {detail && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" onClick={() => open('member')}>
              + Add member
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => open('settle')}>
              Settle up
            </button>
            <button type="button" className="btn btn-light" onClick={() => open('expense')}>
              + Add expense
            </button>
            <button type="button" className="btn btn-danger"onClick={deleteGroupHandler} >
              Delete Group
            </button>
          </div>
        )}
      </div>

      {wait}
      {detailStatus === 'succeeded' && detail && (
        <>
          <div className="card static" style={{ marginBottom: 18 }}>
            <div className="card-head">
              <div>
                <div className="card-title">Balances</div>
                <div className="card-sub">Who owes whom, after all expenses and settlements</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Member</th>
                    <th style={{ textAlign: 'right' }}>Paid</th>
                    <th style={{ textAlign: 'right' }}>Share</th>
                    <th style={{ textAlign: 'right' }}>Net</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.balances.map((b) => (
                    <tr key={b.userId}>
                      <td>{b.member}</td>
                      <td style={{ textAlign: 'right' }} className="mono">{money(b.paid)}</td>
                      <td style={{ textAlign: 'right' }} className="mono">{money(b.owed)}</td>
                      <td style={{ textAlign: 'right' }} className={`mono txn-amt ${Number(b.netBalance) >= 0 ? 'income' : 'expense'}`}>
                        {money(b.netBalance)}
                      </td>
                      <td>{b.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card static">
            <div className="card-head">
              <div>
                <div className="card-title">Expenses</div>
                <div className="card-sub">{detail.expenses.length} recorded</div>
              </div>
            </div>
            {detail.expenses.length === 0 ? (
              <div className="empty-state">
                <div className="et">No expenses yet</div>
                <div className="es">Add the first shared expense.</div>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>Paid by</th>
                      <th>Date</th>
                      <th>Split between</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.expenses.map((e) => (
                      <tr key={e.id}>
                        <td>{e.description}</td>
                        <td style={{ color: '#9aa39f' }}>{e.paidBy}</td>
                        <td style={{ color: '#9aa39f' }}>{showDate(e.date)}</td>
                        <td style={{ color: '#9aa39f' }}>
                          {e.peopleCount} {Number(e.peopleCount) === 1 ? 'person' : 'people'} ({money(e.shareEach)} each)
                        </td>
                        <td style={{ textAlign: 'right' }} className="mono txn-amt expense">{money(e.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {modal === 'member' && (
        <Modal title="Add member" onClose={() => setModal(null)}>
          <form onSubmit={submitMember} noValidate style={{ display: 'grid', gap: 14 }}>
            <FormInput label="Friend's email" type="email" placeholder="friend@example.com" value={form.email} error={errors.email} onChange={(e) => setForm({ email: e.target.value })} />
            <div style={actions}>
              <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button type="submit" className="btn btn-light" disabled={saving}>Add member</button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'expense' && (
        <Modal title="Add shared expense" onClose={() => setModal(null)}>
          <form onSubmit={submitExpense} noValidate style={{ display: 'grid', gap: 14 }}>
            <FormInput label="Description" type="text" placeholder="e.g. Cab to airport" value={form.description} error={errors.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <FormInput label="Amount (&#8377;)" type="number" min="0" step="0.01" value={form.amount} error={errors.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <FormInput as="select" label="Paid by" value={form.paidBy} error={errors.paidBy} onChange={(e) => setForm({ ...form, paidBy: e.target.value })}>
              {memberOptions}
            </FormInput>
            <FormInput label="Date" type="date" value={form.date} error={errors.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontSize: 12, letterSpacing: '.04em', textTransform: 'uppercase', color: '#aab2ad', marginBottom: 8 }}>Split between</legend>
              {members.map((m) => (
                <label key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                  <input type="checkbox" checked={form.participants.includes(m.id)} onChange={() => toggleParticipant(m.id)} />
                  {m.name}
                </label>
              ))}
              {errors.participants && <small role="alert" style={{ color: '#f09a9a' }}>{errors.participants}</small>}
            </fieldset>
            <div style={actions}>
              <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button type="submit" className="btn btn-light" disabled={saving}>{saving ? 'Saving\u2026' : 'Split expense'}</button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'settle' && (
        <Modal title="Settle up" onClose={() => setModal(null)}>
          <form onSubmit={submitSettle} noValidate style={{ display: 'grid', gap: 14 }}>
            <FormInput as="select" label="Who is paying" value={form.fromUser} error={errors.fromUser} onChange={(e) => setForm({ ...form, fromUser: e.target.value })}>
              <option value="">Select member</option>
              {memberOptions}
            </FormInput>
            <FormInput as="select" label="Who is receiving" value={form.toUser} error={errors.toUser} onChange={(e) => setForm({ ...form, toUser: e.target.value })}>
              <option value="">Select member</option>
              {memberOptions}
            </FormInput>
            <FormInput label="Amount (&#8377;)" type="number" min="0" step="0.01" value={form.amount} error={errors.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <div style={actions}>
              <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button type="submit" className="btn btn-light" disabled={saving}>Record settlement</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
