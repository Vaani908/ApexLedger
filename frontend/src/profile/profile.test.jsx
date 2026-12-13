import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api.js';
import * as authModule from '../auth/AuthContext.jsx';
import Profile from './Profile.jsx';

vi.mock('../api.js', () => ({
  api: { updateProfile: vi.fn(), changePassword: vi.fn(), deleteAccount: vi.fn() },
  tokenStore: { get: vi.fn(), set: vi.fn(), clear: vi.fn() },
}));

const user = { id: 1, firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com' };
let setUser;
let logout;

function renderProfile() {
  setUser = vi.fn();
  logout = vi.fn();
  vi.spyOn(authModule, 'useAuth').mockReturnValue({ user, setUser, logout });
  return render(
    <MemoryRouter initialEntries={['/profile']}>
      <Routes>
        <Route path="/profile" element={<Profile />} />
        <Route path="/" element={<p>Home page</p>} />
        <Route path="/dashboard" element={<p>Dashboard page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe('Profile page', () => {
  it('starts with the current details', () => {
    renderProfile();
    expect(screen.getByLabelText('First name')).toHaveValue('Asha');
    expect(screen.getByLabelText('Last name')).toHaveValue('Rao');
    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com');
  });

  it('saves a new name', async () => {
    api.updateProfile.mockResolvedValue({
      id: 1,
      firstName: 'Anya',
      lastName: 'Rao',
      email: 'asha@example.com',
    });
    renderProfile();
    const first = screen.getByLabelText('First name');
    await userEvent.clear(first);
    await userEvent.type(first, 'Anya');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Profile updated.')).toBeVisible();
    expect(api.updateProfile).toHaveBeenCalledWith({
      firstName: 'Anya',
      lastName: 'Rao',
      email: 'asha@example.com',
    });
    expect(setUser).toHaveBeenCalled();
  });

  it('shows a server error when the email is taken', async () => {
    api.updateProfile.mockRejectedValue(new Error('That email is already in use.'));
    renderProfile();
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('That email is already in use.')).toBeVisible();
  });

  it('checks that the new passwords match', async () => {
    renderProfile();
    await userEvent.type(screen.getByLabelText('Current password'), 'secret1');
    await userEvent.type(screen.getByLabelText('New password'), 'newpass1');
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'different');
    await userEvent.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('New passwords do not match.')).toBeVisible();
    expect(api.changePassword).not.toHaveBeenCalled();
  });

  it('changes the password', async () => {
    api.changePassword.mockResolvedValue({ ok: true });
    renderProfile();
    await userEvent.type(screen.getByLabelText('Current password'), 'secret1');
    await userEvent.type(screen.getByLabelText('New password'), 'newpass1');
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'newpass1');
    await userEvent.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('Password updated.')).toBeVisible();
    expect(api.changePassword).toHaveBeenCalledWith({
      currentPassword: 'secret1',
      newPassword: 'newpass1',
    });
  });

  it('deletes the account after confirming', async () => {
    api.deleteAccount.mockResolvedValue({ ok: true });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderProfile();
    await userEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    expect(await screen.findByText('Home page')).toBeInTheDocument();
    expect(api.deleteAccount).toHaveBeenCalled();
    expect(logout).toHaveBeenCalled();
  });

  it('keeps the account when the user says no', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderProfile();
    await userEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    expect(api.deleteAccount).not.toHaveBeenCalled();
  });
});
