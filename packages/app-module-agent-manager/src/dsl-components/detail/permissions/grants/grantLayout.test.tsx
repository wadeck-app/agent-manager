import { fireEvent, screen, within } from '@testing-library/react';
import { render } from '../renderWithFeed.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { overview } from '#commons/situations/permissions.js';

import { permissionsOf, row } from '#dsl-components/detail/deps.js';
import type { CliGrantDto, SessionGrantsDto } from '#dsl-components/detail/deps.js';
import type { PageActions } from '../GuardrailsFeedContext.js';
import { PermissionsPanel } from '../PermissionsPanel.js';

// The clock is frozen: EXPIRY is read once when the file loads, and in a long full run the "10 min left" text became "9 min left" and failed this file (seen twice, 2026-12-24).
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN_NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const SID = '00000000-0000-4000-8000-000000000001';
const session = row({ sessionId: SID, cwd: '/w/shop' });
const FROZEN_NOW = new Date(2026, 11, 24, 12, 0, 0);
const EXPIRY = FROZEN_NOW.getTime() + 600_000;
const grant = (id: string, category: string, over: Partial<CliGrantDto> = {}): CliGrantDto => ({ id, category, mode: 'ttl', sessionId: SID, expiresAt: EXPIRY, remainingMs: 600_000, remainingText: '10 min', usesLeft: null, reason: 'clean the build folder', origin: null, ...over });
const data = (grants: CliGrantDto[]): SessionGrantsDto => ({ ok: true, code: '', sessionId: SID, cwd: '/w/shop', cwdNote: '', grants, errorText: '' });
const revoked = (id: string, category: string) => ({ ok: true, id, category, sessionId: SID, cwd: '/w/shop', auditError: '' });

function renderWith(grants: CliGrantDto[], actions: PageActions = {}) {
  const files = overview([]);
  return render(<PermissionsPanel session={session} feed={{ overview: files, view: permissionsOf(files, SID, session.cwd), error: '', loading: false, reload: vi.fn(), cli: { kind: 'ok', data: data(grants) } }} />, { actions });
}

/** The closest element that holds both nodes. */
function commonAncestor(a: Element, b: Element): Element {
  let node: Element | null = a;
  while (node !== null && !node.contains(b)) {
    node = node.parentElement;
  }
  if (node === null) {
    throw new Error('no common ancestor');
  }
  return node;
}

// jsdom has no layout: the structure is what can be pinned. The title and the trash icon must share one line (a wrapper that is not the row itself).
describe('the bypass row (the table is the only rendering)', () => {
  it('shows the facts and offers the revoke: the trash icon sits on the line of the title, with its accessible name', () => {
    renderWith([grant('a1b2c3d4', 'rm', { usesLeft: 1, mode: 'once' })]);
    const item = screen.getByRole('region', { name: /^This session/ }).querySelector('[data-cli-grant="a1b2c3d4"]') as HTMLElement;
    expect(item.closest('[data-grant-rows]')).not.toBeNull();
    const revoke = within(item).getByRole('button', { name: 'Revoke the rm bypass' });
    const title = within(item).getAllByText('rm')[0] as HTMLElement;
    // The line of the title is a wrapper inside the row, not the row: the icon is not on a line of its own under the text.
    expect(commonAncestor(title, revoke)).not.toBe(item);
    expect(item.querySelector('[data-grant-left]')).toHaveTextContent('10 min left');
    expect(item).not.toHaveTextContent('no use limit');
    expect(item).not.toHaveTextContent('full id');
  });

  it('two bypasses that share their reason and expiry stay two rows, each with its own revoke (no group)', () => {
    const reason = 'ship the fix';
    renderWith([grant('a1b2c3d4', 'git-commit', { reason }), grant('b2c3d4e5', 'git-push', { reason })]);
    const items = document.querySelectorAll('[data-grant-row]');
    expect(items).toHaveLength(2);
    for (const item of items) {
      expect(within(item as HTMLElement).getAllByRole('button', { name: /^Revoke/ })).toHaveLength(1);
    }
    expect(screen.queryByRole('button', { name: /bypasses:/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /bypass details/ })).toBeNull();
  });

  it('Revoke asks first, then runs the page action for this bypass only', async () => {
    const revokeBypass = vi.fn().mockResolvedValue(revoked('a1b2c3d4', 'rm'));
    renderWith([grant('a1b2c3d4', 'rm')], { revokeBypass });
    fireEvent.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    expect(revokeBypass).not.toHaveBeenCalled();
    expect(screen.getByText('Revoke the rm bypass (10 min left)? The guardrail applies again to this session at once.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Revoked the rm bypass (a1b2c3d4)');
    expect(revokeBypass).toHaveBeenCalledTimes(1);
    expect(revokeBypass).toHaveBeenCalledWith({ id: 'a1b2c3d4', sessionId: SID });
  });
});

describe('the blocks of the Permissions tab', () => {
  it('lists the five blocks as named regions, in this order', () => {
    renderWith([grant('a1b2c3d4', 'rm')]);
    const names = screen.getAllByRole('region').map((block) => block.getAttribute('aria-label') ?? block.querySelector('h3')?.getAttribute('aria-label') ?? block.querySelector('h3')?.textContent);
    expect(names).toEqual(['This session, 1', 'Other sessions of this project, 0', 'Blocked', 'Request a bypass', 'Rules']);
  });

  it('the grant sections are headings of level 3 that carry their count, and the rows sit under the heading of their section', () => {
    renderWith([grant('a1b2c3d4', 'rm')]);
    const mine = screen.getByRole('region', { name: /^This session/ });
    expect(within(mine).getByRole('heading', { level: 3, name: 'This session, 1' })).toBeInTheDocument();
    expect(within(mine).getByRole('list')).toHaveAttribute('data-grant-rows');
    expect(within(screen.getByRole('region', { name: /^Other sessions of this project/ })).getByRole('heading', { level: 3, name: 'Other sessions of this project, 0' })).toBeInTheDocument();
  });
});
