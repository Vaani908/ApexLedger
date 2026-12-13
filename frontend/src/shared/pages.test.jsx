import '@testing-library/jest-dom/vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { validateItem } from '../bills/BillsSubscriptions.jsx';
import { validateBudget } from '../budgets/Budgets.jsx';
import { validateTransfer } from '../dashboard/Dashboard.jsx';
import { validateGoal } from '../goals/Goals.jsx';
import { validateExpense, validateSettle } from '../groups/GroupDetail.jsx';
import alertsReducer, { fetchAlerts, markSeen } from '../alerts/alertsSlice.js';
import { categoryColor, money, showDate } from './format.js';

describe('form validation', () => {
  it('budget needs a category and a positive limit', () => {
    expect(validateBudget({ categoryId: '', limit: '' })).toEqual({
      categoryId: 'Choose a category',
      limit: 'Enter a limit greater than 0',
    });
    expect(validateBudget({ categoryId: '5', limit: '300' })).toEqual({});
  });

  it('goal needs a name, a target and a future date', () => {
    const errors = validateGoal({ name: ' ', target: '0', current: '-1', deadline: '2001-01-01' });
    expect(Object.keys(errors).sort()).toEqual(['current', 'deadline', 'name', 'target']);
    expect(validateGoal({ name: 'Bike', target: '900', current: '0', deadline: '2999-01-01' })).toEqual({});
  });

  it('shared expense needs at least one person to split with', () => {
    const base = { description: 'Cab', amount: '100', paidBy: '1', date: '2026-12-01', participants: [1] };
    expect(validateExpense(base)).toEqual({});
    expect(validateExpense({ ...base, participants: [] }).participants).toMatch(/at least one/);
    expect(validateExpense({ ...base, amount: '-4' }).amount).toBeTruthy();
  });

  it('settle up must be between two different people', () => {
    expect(validateSettle({ fromUser: '1', toUser: '1', amount: '10' }).toUser).toBe('Choose a different person');
    expect(validateSettle({ fromUser: '1', toUser: '2', amount: '10' })).toEqual({});
  });

  it('bill needs a name, category, amount and date', () => {
    expect(Object.keys(validateItem({ name: '', categoryId: '', amount: '', date: '' })).sort()).toEqual([
      'amount',
      'categoryId',
      'date',
      'name',
    ]);
  });

  it('transfer cannot use the same account twice', () => {
    expect(validateTransfer({ from: '1', to: '1', amount: '5' }).to).toBe('Choose a different account');
    expect(validateTransfer({ from: '1', to: '2', amount: '5' })).toEqual({});
  });
});

describe('helpers', () => {
  it('formats rupees and dates', () => {
    expect(money(1234.5)).toContain('1,234.50');
    expect(showDate('2026-12-09')).toMatch(/9 Dec 2026/);
    expect(showDate('')).toBe('');
  });

  it('gives the same colour to the same category', () => {
    expect(categoryColor('Food & Dining')).toBe(categoryColor('Food & Dining'));
    expect(categoryColor('Food & Dining')).toMatch(/^#/);
  });
});

describe('alerts slice', () => {
  it('counts new alerts until the bell is opened', () => {
    let state = alertsReducer(undefined, fetchAlerts.fulfilled([{ id: 1 }, { id: 2 }], 'req'));
    expect(state.items).toHaveLength(2);
    expect(state.seen).toBe(0);
    state = alertsReducer(state, markSeen());
    expect(state.seen).toBe(2);
  });
});

