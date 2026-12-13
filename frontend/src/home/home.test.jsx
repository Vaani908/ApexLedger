import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as authModule from '../auth/AuthContext.jsx';
import Home from './Home.jsx';

function renderHome(user) {
  vi.spyOn(authModule, 'useAuth').mockReturnValue({ user });
  return render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
}

describe('Home page', () => {
  it('shows Sign in and Get Started to a guest', () => {
    renderHome(null);
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/signup');
  });

  it('shows Dashboard links to a logged-in user', () => {
    renderHome({ firstName: 'Asha' });
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: 'Go to Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(screen.getAllByRole('link', { name: /Go to Dashboard/ }).length).toBeGreaterThanOrEqual(
      3,
    );
  });

  it('adds the page style while open and removes it when closed', () => {
    const before = document.head.querySelectorAll('style').length;
    const { unmount } = renderHome(null);
    expect(document.head.querySelectorAll('style').length).toBe(before + 1);
    unmount();
    expect(document.head.querySelectorAll('style').length).toBe(before);
  });
});
