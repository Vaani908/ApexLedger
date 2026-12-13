import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import PageStyle from '../shared/PageStyle.jsx';
import css from './profile.css?inline';

const noNotice = { text: '', kind: '' };

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState({
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    email: user.email || '',
  });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [profileNotice, setProfileNotice] = useState(noNotice);
  const [passwordNotice, setPasswordNotice] = useState(noNotice);

  const setP = (field) => (event) => setProfile((p) => ({ ...p, [field]: event.target.value }));
  const setW = (field) => (event) => setPw((p) => ({ ...p, [field]: event.target.value }));

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileNotice(noNotice);
    try {
      const updated = await api.updateProfile({
        firstName: profile.firstName.trim(),
        lastName: profile.lastName.trim(),
        email: profile.email.trim(),
      });
      setUser({ ...user, ...updated });
      setProfile({
        firstName: updated.firstName,
        lastName: updated.lastName,
        email: updated.email,
      });
      setProfileNotice({ text: 'Profile updated.', kind: 'success' });
    } catch (err) {
      setProfileNotice({ text: err.message || 'Could not update profile.', kind: 'error' });
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordNotice(noNotice);
    if (pw.next !== pw.confirm) {
      return setPasswordNotice({ text: 'New passwords do not match.', kind: 'error' });
    }
    try {
      await api.changePassword({ currentPassword: pw.current, newPassword: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      setPasswordNotice({ text: 'Password updated.', kind: 'success' });
    } catch (err) {
      setPasswordNotice({ text: err.message || 'Could not update password.', kind: 'error' });
    }
  };

  const removeAccount = async () => {
    const sure = window.confirm(
      'This will permanently delete your account and all of your ApexLedger data. This cannot be undone. Continue?',
    );
    if (!sure) return;
    try {
      await api.deleteAccount();
      logout();
      navigate('/');
    } catch (err) {
      setProfileNotice({ text: err.message || 'Could not delete account.', kind: 'error' });
    }
  };

  return (
    <>
      <PageStyle css={css} />
      <div className="glow">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
      </div>
      <div className="wrapper">
        <div className="topbar">
          <Link className="back" to="/dashboard">
            ← Back to dashboard
          </Link>
          <div className="brand">
            <span className="mark"></span> ApexLedger
          </div>
        </div>
        <h1>Your profile</h1>
        <p className="sub">Update your info, change your password, or manage your account.</p>
        <div className="card">
          <h2>Profile information</h2>
          <div className="card-sub">Your name and email address.</div>
          <div
            className={`notice ${profileNotice.kind}`}
            id="profile-notice"
            style={{ display: profileNotice.text ? 'block' : 'none' }}
          >
            {profileNotice.text}
          </div>
          <form id="profile-form" onSubmit={saveProfile}>
            <div className="row">
              <div className="field">
                <label htmlFor="pfname">First name</label>
                <input
                  id="pfname"
                  value={profile.firstName}
                  onChange={setP('firstName')}
                  type="text"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="plname">Last name</label>
                <input
                  id="plname"
                  value={profile.lastName}
                  onChange={setP('lastName')}
                  type="text"
                  required
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="pemail">Email</label>
              <input
                id="pemail"
                value={profile.email}
                onChange={setP('email')}
                type="email"
                required
              />
            </div>
            <button className="btn btn-light" type="submit">
              Save changes
            </button>
          </form>
        </div>
        <div className="card">
          <h2>Change password</h2>
          <div className="card-sub">Choose a new password of at least 6 characters.</div>
          <div
            className={`notice ${passwordNotice.kind}`}
            id="password-notice"
            style={{ display: passwordNotice.text ? 'block' : 'none' }}
          >
            {passwordNotice.text}
          </div>
          <form id="password-form" onSubmit={savePassword}>
            <div className="field">
              <label htmlFor="current-password">Current password</label>
              <input
                id="current-password"
                value={pw.current}
                onChange={setW('current')}
                type="password"
                placeholder="••••••••"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                value={pw.next}
                onChange={setW('next')}
                type="password"
                placeholder="••••••••"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                value={pw.confirm}
                onChange={setW('confirm')}
                type="password"
                placeholder="••••••••"
                required
              />
            </div>
            <button className="btn btn-light" type="submit">
              Update password
            </button>
          </form>
        </div>
        <div className="card danger-zone">
          <h2>Danger zone</h2>
          <div className="card-sub">
            Permanently delete your account and all of its data. This can't be undone.
          </div>
          <button
            className="btn btn-danger"
            id="delete-account-btn"
            type="button"
            onClick={removeAccount}
          >
            Delete account
          </button>
        </div>
      </div>
    </>
  );
}
