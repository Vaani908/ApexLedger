import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import FormInput from '../shared/FormInput.jsx';
import { showDate } from '../shared/format.js';
import Modal from '../shared/Modal.jsx';
import PageState from '../shared/PageState.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import { createGroup, fetchGroups } from './groupsSlice.js';

export default function Groups() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { items, status, saving, error } = useSelector((s) => s.groups);
  const [name, setName] = useState(null); 
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    dispatch(fetchGroups());
  }, [dispatch]);

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError('Enter a group name');
      return;
    }
    const result = await dispatch(createGroup(name.trim()));
    if (createGroup.fulfilled.match(result)) {
      toast.success('Group created');
      setName(null);
      navigate(`/groups/${result.payload.id}`);
    } else toast.error(result.payload || 'Could not create the group');
  };

  const wait = PageState({ status, error, onRetry: () => dispatch(fetchGroups()) });

  return (
    <section className="view active">
      <div className="view-head">
        <div>
          <div className="kicker">SHARED COSTS</div>
          <h1>Group expenses</h1>
          <p>Split trips and bills with friends and see who owes whom.</p>
        </div>
        <button
          type="button"
          className="btn btn-light"
          disabled={status !== 'succeeded'}
          onClick={() => {
            setNameError('');
            setName('');
          }}
        >
          + New group
        </button>
      </div>

      {wait}
      {status === 'succeeded' &&
        (items.length === 0 ? (
          <div className="empty-state">
            <div className="et">No groups yet</div>
            <div className="es">Create a group, add your friends by email and start splitting.</div>
          </div>
        ) : (
          <div className="budget-grid">
            {items.map((group) => (
              <button
                type="button"
                key={group.id}
                className="card"
                style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit', font: 'inherit' }}
                onClick={() => navigate(`/groups/${group.id}`)}
              >
                <div className="card-title">{group.name}</div>
                <div className="card-sub">
                  {group.members} {Number(group.members) === 1 ? 'member' : 'members'} &middot; created {showDate(group.createdAt)}
                </div>
              </button>
            ))}
          </div>
        ))}

      {name !== null && (
        <Modal title="New group" onClose={() => setName(null)}>
          <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 14 }}>
            <FormInput label="Group name" type="text" placeholder="e.g. Goa Trip" value={name} error={nameError} onChange={(e) => { setName(e.target.value); setNameError(''); }} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setName(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-light" disabled={saving}>
                {saving ? 'Creating\u2026' : 'Create group'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
