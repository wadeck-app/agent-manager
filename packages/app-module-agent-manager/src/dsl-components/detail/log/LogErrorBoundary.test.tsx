import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LogErrorBoundary } from './LogErrorBoundary.js';
import { SUBAGENT_PREFS_KEY } from './subagents/subagentPrefs.js';

function Boom({ fail }: { fail: boolean }) {
  if (fail) {
    throw new Error('Maximum update depth exceeded');
  }
  return <p>the log</p>;
}

describe('the log of a session that cannot be drawn', () => {
  beforeEach(() => {
    // React and the boundary log the error to the console on purpose: silenced here, asserted below.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('says what failed, the reason, and what to do, instead of a bare error', () => {
    render(
      <LogErrorBoundary onReload={vi.fn()}>
        <Boom fail />
      </LogErrorBoundary>,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The log of this session could not be drawn');
    expect(alert).toHaveTextContent('Maximum update depth exceeded');
    expect(alert).toHaveTextContent('reset the panel settings');
    expect(screen.getByRole('button', { name: /reset the panel settings/i })).toBeInTheDocument();
  });

  it('"Reset the panel settings and reload" forgets the saved panel choices, then reloads', () => {
    window.localStorage.setItem(SUBAGENT_PREFS_KEY, JSON.stringify({ collapsed: false }));
    const onReload = vi.fn();
    render(
      <LogErrorBoundary onReload={onReload}>
        <Boom fail />
      </LogErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: /reset the panel settings/i }));
    expect(window.localStorage.getItem(SUBAGENT_PREFS_KEY)).toBeNull();
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('a storage that refuses the reset says so, and does not reload', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const onReload = vi.fn();
    render(
      <LogErrorBoundary onReload={onReload}>
        <Boom fail />
      </LogErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: /reset the panel settings/i }));
    expect(onReload).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('could not be reset');
  });

  it('Try again draws the log again', () => {
    let fail = true;
    function Flaky() {
      return <Boom fail={fail} />;
    }
    render(
      <LogErrorBoundary onReload={vi.fn()}>
        <Flaky />
      </LogErrorBoundary>,
    );
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.getByText('the log')).toBeInTheDocument();
  });

  it('draws the children as they are while nothing fails', () => {
    render(
      <LogErrorBoundary onReload={vi.fn()}>
        <Boom fail={false} />
      </LogErrorBoundary>,
    );
    expect(screen.getByText('the log')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
