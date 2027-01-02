import { cleanup, render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StaleModuleNotice } from '../ui/banner/StaleModuleNotice.js';
import { runAction } from './http.js';
import { resetModuleStale } from './staleModule.js';

afterEach(() => {
  cleanup();
  resetModuleStale();
  vi.unstubAllGlobals();
});

describe('StaleModuleNotice', () => {
  it('shows nothing until a write was refused twice for its token, then a one-line notice with a Reload button that reloads the page', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    render(<StaleModuleNotice />);
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
    await act(async () => {
      await runAction(() => Promise.reject(Object.assign(new Error('[csrf-invalid] x'), { status: 403 })));
    });
    const button = await screen.findByRole('button', { name: 'Reload' });
    expect(document.body.textContent).not.toMatch(/csrf|GET \/|T-\d\d|token/i);
    button.click();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
