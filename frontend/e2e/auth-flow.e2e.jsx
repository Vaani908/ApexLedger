import { configure, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../src/App.jsx';
import { AuthProvider } from '../src/auth/AuthContext.jsx';
import { ThemeProvider } from '../src/shared/ThemeContext.jsx';
import { ToastProvider } from '../src/shared/ToastContext.jsx';
import { store } from '../src/store.js';

configure({ asyncUtilTimeout: 6000 });

const email = `asha${Date.now()}@example.com`;

function renderApp(path) {
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </Provider>,
  );
}

describe('auth flow against the browser data layer', () => {
  it('signs up, edits the profile, logs out and logs in again', async () => {
    const user = userEvent.setup();
    localStorage.clear();

    const first = renderApp('/profile');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    first.unmount();

    const view = renderApp('/');
    await user.click(screen.getByRole('link', { name: 'Get Started' }));
    await user.type(await screen.findByLabelText('First name'), 'Asha');
    await user.type(screen.getByLabelText('Last name'), 'Rao');
    await user.type(screen.getByLabelText('Email'), email);
    await user.type(screen.getByLabelText('Password'), 'secret12');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Create account/ }));
    expect(await screen.findByText('Welcome back, Asha')).toBeInTheDocument();

    await user.click(screen.getByText('Asha', { selector: '.user-name' }));
    await user.click(screen.getByRole('link', { name: 'Profile' }));
    const firstName = await screen.findByLabelText('First name');
    expect(firstName).toHaveValue('Asha');
    await user.clear(firstName);
    await user.type(firstName, 'Anya');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Profile updated.')).toBeVisible();

    await user.type(screen.getByLabelText('Current password'), 'nope-nope');
    await user.type(screen.getByLabelText('New password'), 'newpass12');
    await user.type(screen.getByLabelText('Confirm new password'), 'newpass12');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('Current password is incorrect.')).toBeVisible();
    await user.clear(screen.getByLabelText('Current password'));
    await user.type(screen.getByLabelText('Current password'), 'secret12');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('Password updated.')).toBeVisible();
    view.unmount();

    const again = renderApp('/dashboard');
    expect(await screen.findByText('Welcome back, Anya')).toBeInTheDocument();
    await user.click(screen.getByText('Anya', { selector: '.user-name' }));
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    again.unmount();

    renderApp('/login');
    await user.type(await screen.findByLabelText('Email'), email);
    await user.type(screen.getByLabelText('Password'), 'secret12');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByText('Incorrect email or password.')).toBeVisible();
    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'newpass12');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));
    await waitFor(() => expect(screen.getByText('Welcome back, Anya')).toBeInTheDocument());
  });
});
