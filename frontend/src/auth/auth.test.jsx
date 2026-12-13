import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, tokenStore } from '../api.js';
import { AuthProvider } from './AuthContext.jsx';
import Login from './Login.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import Signup, { scorePassword } from './Signup.jsx';

vi.mock('../api.js', () => ({
  api: { login: vi.fn(), signup: vi.fn(), me: vi.fn() },
  tokenStore: { get: vi.fn(), set: vi.fn(), clear: vi.fn() },
}));

const person = { id: 1, firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com' };

function renderAt(path, extraRoutes = null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/dashboard" element={<p>Dashboard page</p>} />
          {extraRoutes}
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  tokenStore.get.mockReturnValue(null);
});

describe('Login page', () => {
  it('signs in and opens the dashboard', async () => {
    api.login.mockResolvedValue({ token: 'T', user: person });
    renderAt('/login');
    await userEvent.type(screen.getByLabelText('Email'), ' asha@example.com ');
    await userEvent.type(screen.getByLabelText('Password'), 'secret1');
    await userEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(api.login).toHaveBeenCalledWith({ email: 'asha@example.com', password: 'secret1' });
    expect(tokenStore.set).toHaveBeenCalledWith('T');
  });

  it('shows the error from the server', async () => {
    api.login.mockRejectedValue(new Error('Incorrect email or password.'));
    renderAt('/login');
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpw');
    await userEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByText('Incorrect email or password.')).toBeVisible();
  });

  it('remembers the email when Remember me is ticked', async () => {
    api.login.mockResolvedValue({ token: 'T', user: person });
    renderAt('/login');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret1');
    await userEvent.click(screen.getByLabelText('Remember me'));
    await userEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    await screen.findByText('Dashboard page');
    expect(localStorage.getItem('apexledger_remember_email')).toBe('asha@example.com');
  });

  it('fills in a remembered email', () => {
    localStorage.setItem('apexledger_remember_email', 'saved@example.com');
    renderAt('/login');
    expect(screen.getByLabelText('Email')).toHaveValue('saved@example.com');
  });

  it('does not call the server when the form is empty', async () => {
    renderAt('/login');
    await userEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(api.login).not.toHaveBeenCalled();
  });
});

describe('Signup page', () => {
  async function fillForm(password) {
    await userEvent.type(screen.getByLabelText('First name'), 'Asha');
    await userEvent.type(screen.getByLabelText('Last name'), 'Rao');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), password);
    await userEvent.click(screen.getByRole('checkbox'));
  }

  it('scores a password from 0 to 4', () => {
    expect(scorePassword('')).toBe(0);
    expect(scorePassword('abcdef')).toBe(1);
    expect(scorePassword('abcdef1')).toBe(2);
    expect(scorePassword('Abcdefgh12')).toBe(4);
  });

  it('shows the strength bars while typing', async () => {
    renderAt('/signup');
    await userEvent.type(screen.getByLabelText('Password'), 'Abcdefgh12');
    expect(document.querySelectorAll('.strength span.active')).toHaveLength(4);
  });

  it('rejects a weak password', async () => {
    renderAt('/signup');
    await fillForm('abcdef');
    await userEvent.click(screen.getByRole('button', { name: /Create account/ }));
    expect(await screen.findByText(/Choose a stronger password/)).toBeVisible();
    expect(api.signup).not.toHaveBeenCalled();
  });

  it('creates the account and opens the dashboard', async () => {
    api.signup.mockResolvedValue({ token: 'T2', user: person });
    renderAt('/signup');
    await fillForm('secret12');
    await userEvent.click(screen.getByRole('button', { name: /Create account/ }));
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(api.signup).toHaveBeenCalledWith({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha@example.com',
      password: 'secret12',
    });
  });

  it('shows the error when the email is already used', async () => {
    api.signup.mockRejectedValue(new Error('An account with this email already exists.'));
    renderAt('/signup');
    await fillForm('secret12');
    await userEvent.click(screen.getByRole('button', { name: /Create account/ }));
    expect(await screen.findByText('An account with this email already exists.')).toBeVisible();
  });
});

describe('ProtectedRoute', () => {
  const secret = (
    <Route element={<ProtectedRoute />}>
      <Route path="/secret" element={<p>Secret page</p>} />
    </Route>
  );

  it('sends a guest to the login page', async () => {
    renderAt('/secret', secret);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('restores the session from a saved token', async () => {
    tokenStore.get.mockReturnValue('SAVED');
    api.me.mockResolvedValue(person);
    renderAt('/secret', secret);
    expect(await screen.findByText('Secret page')).toBeInTheDocument();
    await waitFor(() => expect(api.me).toHaveBeenCalled());
  });

  it('clears an invalid token and asks for login', async () => {
    tokenStore.get.mockReturnValue('BAD');
    api.me.mockRejectedValue(new Error('Please log in again.'));
    renderAt('/secret', secret);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(tokenStore.clear).toHaveBeenCalled();
  });
});
