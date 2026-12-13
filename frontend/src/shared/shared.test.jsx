import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FormInput from './FormInput.jsx';
import Modal from './Modal.jsx';
import { ToastProvider, useToast } from './ToastContext.jsx';
import { useDebounce, usePagination } from './hooks.js';

afterEach(() => vi.useRealTimers());

function ToastButton() {
  const toast = useToast();
  return <button onClick={() => toast.success('Saved')}>go</button>;
}

describe('Toast', () => {
  it('shows a message and removes it after a few seconds', () => {
    vi.useFakeTimers();
    render(<ToastProvider><ToastButton /></ToastProvider>);
    fireEvent.click(screen.getByText('go'));
    expect(screen.getByText('Saved')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });
});

describe('Modal', () => {
  it('closes on Escape and on the X button', () => {
    const onClose = vi.fn();
    render(<Modal title="Add" onClose={onClose}><p>body</p></Modal>);
    expect(screen.getByRole('dialog', { name: 'Add' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('FormInput', () => {
  it('links the label to the field and shows the error', () => {
    render(<FormInput label="Amount" error="Enter a positive amount" defaultValue="" />);
    expect(screen.getByLabelText('Amount')).toBeInvalid();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a positive amount');
  });
});

describe('hooks', () => {
  it('useDebounce waits before updating', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: 'a' } });
    rerender({ v: 'ab' });
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe('ab');
  });

  it('usePagination slices the list', () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    const { result } = renderHook(() => usePagination(items, 8));
    expect(result.current.pages).toBe(3);
    expect(result.current.slice).toHaveLength(8);
    act(() => result.current.setPage(3));
    expect(result.current.slice).toEqual([16, 17, 18, 19]);
  });
});
