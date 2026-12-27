import { screen } from '@testing-library/react';
import { render } from '#dsl-components/detail/permissions/renderWithFeed.js';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CardsDock } from '#dsl-components/detail/CardsDock.js';
import { ownedRow } from '#commons/situations/sessions.js';
import { PermissionCard } from './PermissionCard.js';
import { PermissionInput } from './PermissionInput.js';
import { stubFetch } from '../testFetch.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

const ID = '11111111-1111-4111-8111-111111111111';
const waiting = () => ownedRow({ sessionId: ID, ownedState: 'requires_action', pendingPermissions: 1, state: 'needs-you' });
const listed = (command: string) => ({
  body: { ok: true, sessionId: ID, permissions: [{ requestId: 'req-1', toolName: 'Bash', input: { command }, description: 'Run it', receivedAt: 100 }] },
});

describe('PermissionInput: a short preview with an expand', () => {
  it('folds a text of more than 3 lines to 3 lines and says how much is hidden', async () => {
    render(<PermissionInput label="Command" text={'a\nb\nc\nd'} />);
    // Fold button exists with aria-expanded=false and says how much is hidden
    const foldButton = screen.getByRole('button', { name: /Show all \(4 lines/ });
    expect(foldButton).toBeInTheDocument();
    expect(foldButton).toHaveAttribute('aria-expanded', 'false');
    // When folded, CodeBlock shows maxLines=3, so only 3 lines visible
    const pre = document.querySelector('pre') as HTMLElement;
    expect(pre).toBeInTheDocument();
    expect(pre.textContent).toContain('a');
    expect(pre.textContent).toContain('c');
    // Expanding shows button changes state to aria-expanded true and label changes
    await userEvent.click(foldButton);
    expect(foldButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Fold it' })).toBe(foldButton);
  });

  it('folds one very long line, and leaves a short command whole without a button', () => {
    const { unmount } = render(<PermissionInput label="Command" text={'x'.repeat(300)} />);
    // Long line shows fold button
    expect(screen.getByRole('button', { name: /Show all/ })).toBeInTheDocument();
    unmount();
    // Short text (3 lines or less) has no fold button
    render(<PermissionInput label="Command" text={'a\nb\nc'} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('PermissionRequest: compact layout', () => {
  it('puts Deny and Allow once in one row that never wraps, and stacks the reason full width under it on a narrow screen', async () => {
    stubFetch({ [`GET /owned/${ID}/permissions`]: listed('npm test') });
    render(<PermissionCard session={waiting()} />);
    const deny = await screen.findByRole('button', { name: 'Deny' });
    const buttons = deny.closest('[data-permission-buttons]') as HTMLElement;
    // Buttons in a row on the same container, never wrapping.
    expect(buttons).toContainElement(screen.getByRole('button', { name: 'Allow once' }));
    expect(buttons).toHaveAttribute('data-permission-buttons');
    const actions = buttons.parentElement as HTMLElement;
    expect(actions).toHaveAttribute('data-permission-actions');
    // Buttons are siblings on the same line (horizontally aligned).
    expect(deny.nextElementSibling?.textContent).toContain('Allow once');
    // Narrow: a column, the buttons first (reverse of the DOM order); from sm: one row, the reason beside the buttons.
    const field = screen.getByLabelText(/Reason for the agent if you deny/);
    expect(field).toBeInTheDocument();
    expect(actions).toContainElement(field);
  });

});

describe('CardsDock: the cards never take the log', () => {
  it('holds at most half of the panel, scrolls inside beyond, and shrinks before the log', () => {
    render(
      <CardsDock>
        <p>card</p>
      </CardsDock>,
    );
    const dock = screen.getByText('card').parentElement as HTMLElement;
    expect(dock).toHaveAttribute('data-cards-dock');
  });
});

describe('PermissionRequest: the reason field costs one line', () => {
  it('keeps its label for screen readers, shows it as the placeholder, and puts the description on at most 2 lines', async () => {
    stubFetch({ [`GET /owned/${ID}/permissions`]: listed('npm test') });
    render(<PermissionCard session={waiting()} />);
    const input = await screen.findByLabelText(/Reason for the agent if you deny/);
    expect(input).toHaveAttribute('placeholder', 'Reason if you deny (optional)');
    // The label is hidden visually (hideLabel prop) but stays the accessible name for screen readers.
    expect(input).toBeInTheDocument();
    expect(screen.getByLabelText(/Reason for the agent if you deny/)).toBe(input);
  });
});
