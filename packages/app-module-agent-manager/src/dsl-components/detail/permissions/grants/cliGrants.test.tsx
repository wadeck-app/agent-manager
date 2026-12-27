import { descriptionOf, focusByKeyboard, hoverTip, liveTooltip } from '#dsl-components/detail/status/liveTooltip.js';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { render } from '../renderWithFeed.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { overview } from '#commons/situations/permissions.js';
import { stubFetch } from '#dsl-components/owned/testFetch.js';
import { permissionsOf, row } from '#dsl-components/detail/deps.js';
import type { CliGrantDto, SessionGrantsDto } from '#dsl-components/detail/deps.js';
import { PermissionsPanel } from '../PermissionsPanel.js';
import type { CliGrantsState, SessionGrantsFeed } from './useSessionGrants.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const SID = '00000000-0000-4000-8000-000000000001';
const session = row({ sessionId: SID, cwd: '/w/shop' });
const cliGrant = (id: string, over: Partial<CliGrantDto> = {}): CliGrantDto => ({ id, category: 'rm', mode: 'once', sessionId: SID, expiresAt: Date.now() + 600_000, remainingMs: 600_000, remainingText: '10 min', usesLeft: 1, reason: 'clean the build folder', origin: null, ...over });
const data = (grants: CliGrantDto[], over: Partial<SessionGrantsDto> = {}): SessionGrantsDto => ({ ok: true, code: '', sessionId: SID, cwd: '/w/shop', cwdNote: '', grants, errorText: '', ...over });

function feed(cli: CliGrantsState, extra: Partial<SessionGrantsFeed> = {}): SessionGrantsFeed {
  const files = overview([]);
  return { overview: files, view: permissionsOf(files, SID, session.cwd), error: '', loading: false, reload: vi.fn(), cli, ...extra };
}

const revokedOk = { ok: true, id: 'a1b2c3d4', category: 'rm', sessionId: SID, cwd: '/w/shop', auditError: '' };

describe('the bypasses of the session from the admin CLI', () => {
  it('lists category, time left, the use limit (only when there is one) and the reason; the full id is in the tooltip, no "read from files" label', () => {
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4'), cliGrant('b2c3d4e5', { category: 'interpreter-exec', mode: 'ttl', usesLeft: null, reason: '' })]) })} />);
    const mine = screen.getByRole('region', { name: /^This session/ });
    const first = mine.querySelector('[data-cli-grant="a1b2c3d4"]') as HTMLElement;
    expect(within(first).getByText('rm')).toBeInTheDocument();
    expect(first.querySelector('[data-grant-uses]')).toHaveTextContent('1 use left');
    expect(first.querySelector('[data-grant-left]')).toHaveTextContent('10 min left');
    // No key link on the row any more: the reason and the ids are in the tooltip of the category (the table keeps the reason out of the row).
    expect(first.querySelector('[data-full-session]')).toBeNull();
    hoverTip(first.querySelector('[data-grant-reason]') as HTMLElement);
    expect(liveTooltip()).toHaveTextContent('clean the build folder');
    expect(liveTooltip()).toHaveTextContent(`Session id${SID}`);
    expect(liveTooltip()).toHaveTextContent('Bypass ida1b2c3d4');
    const second = mine.querySelector('[data-cli-grant="b2c3d4e5"]') as HTMLElement;
    expect(second.querySelector('[data-grant-uses]')).toBeNull();
    expect(second).not.toHaveTextContent('no use limit');
    hoverTip(second.querySelector('[data-grant-reason]') as HTMLElement);
    expect(liveTooltip()).toHaveTextContent('No reason given');
    expect(screen.queryByText('read from files (admin CLI not found)')).toBeNull();
  });

  it('counts down every second without a new request, and a grant that ran out cannot be revoked', () => {
    vi.useFakeTimers();
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4', { expiresAt: Date.now() + 65_000 })]) })} />);
    const text = (): string => document.querySelector('[data-grant-left]')?.textContent ?? '';
    expect(text()).toContain('1 min left');
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(text()).toContain('55 s left');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(text()).toContain('expired');
    expect(screen.getByRole('button', { name: 'Revoke the rm bypass' })).toBeDisabled();
  });

  it('says that the folder changed: cwd used, and the empty list in words', () => {
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([], { cwd: '/w/moved', cwdNote: 'cwd used: /w/moved (the session moved from /w/shop)' }) })} />);
    expect(screen.getByText('cwd used: /w/moved (the session moved from /w/shop)')).toBeInTheDocument();
    expect(screen.getByText('No active bypass for this session.')).toBeInTheDocument();
  });

  it('a CLI failure is an alert with the message and the fix; the list is not shown as empty and the files do not replace it', () => {
    render(<PermissionsPanel session={session} feed={feed({ kind: 'error', text: 'x is not valid JSON. Fix or delete the file.', cwd: '/w/shop', cwdNote: '' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('The bypasses of this session could not be read from the plugin: x is not valid JSON. Fix or delete the file.');
    expect(screen.queryByText('No active bypass for this session.')).toBeNull();
    expect(screen.queryByText('read from files (admin CLI not found)')).toBeNull();
  });

  it('Revoke asks for a confirmation that names the category and the time left; Cancel sends nothing', () => {
    const revokeBypass = vi.fn().mockResolvedValue(revokedOk);
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4')]) })} />, { actions: { revokeBypass } });
    fireEvent.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    expect(screen.getByText('Revoke the rm bypass (10 min left)? The guardrail applies again to this session at once.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Confirm revoke' })).toBeNull();
    expect(revokeBypass).not.toHaveBeenCalled();
  });

  it('Confirm runs the page action with the bypass id and the session id, shows the result and reloads the list', async () => {
    const reload = vi.fn();
    const revokeBypass = vi.fn().mockResolvedValue(revokedOk);
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4')]) }, { reload })} />, { actions: { revokeBypass } });
    fireEvent.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Revoked the rm bypass (a1b2c3d4). The guardrail applies again to this session.');
    expect(revokeBypass).toHaveBeenCalledWith({ id: 'a1b2c3d4', sessionId: SID });
    expect(reload).toHaveBeenCalled();
  });

  // User feedback 2026-12-06: every button gives feedback. The revoke icon of the row is busy while the PIN and the plugin answer.
  it('the revoke button of the row is busy (aria-busy) while the request runs', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const revokeBypass = vi.fn(async () => {
      await gate;
      return revokedOk;
    });
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4')]) })} />, { actions: { revokeBypass } });
    fireEvent.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Revoke the rm bypass' })).toHaveAttribute('aria-busy', 'true'));
    release();
    expect(await screen.findByRole('status')).toHaveTextContent('Revoked the rm bypass');
  });

  it('a refusal (PIN cancelled, grant gone, plugin error) is an alert with the server text; the row stays and nothing claims success', async () => {
    const revokeBypass = vi.fn().mockRejectedValue(Object.assign(new Error('No active bypass a1b2c3d4 for session x. Refresh the list.'), { status: 409 }));
    const reload = vi.fn();
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4')]) }, { reload })} />, { actions: { revokeBypass } });
    fireEvent.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The rm bypass a1b2c3d4 was not revoked. No active bypass a1b2c3d4 for session x. Refresh the list.'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(document.querySelector('[data-cli-grant="a1b2c3d4"]')).not.toBeNull();
    expect(reload).toHaveBeenCalled();
  });

  it('a revoke whose audit line failed says so as a warning next to the success', async () => {
    const revokeBypass = vi.fn().mockResolvedValue({ ...revokedOk, auditError: 'The audit line could not be written to /c/audit: EACCES. The bypass IS revoked.' });
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4')]) })} />, { actions: { revokeBypass } });
    fireEvent.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Revoked the rm bypass (a1b2c3d4)');
    expect(screen.getByRole('alert')).toHaveTextContent('The audit line could not be written');
  });

  it('a page that did not wire the revoke says how to wire it as an alert, sends nothing, and the row stays', async () => {
    const { calls } = stubFetch({});
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4')]) })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/The rm bypass a1b2c3d4 was not revoked\..*does not run \$actions\.revokeBypass/));
    expect(screen.queryByRole('status')).toBeNull();
    expect(document.querySelector('[data-cli-grant="a1b2c3d4"]')).not.toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('a revoke that sent nothing (the same action still runs) says it was not sent, claims no success and leaves the button not busy', async () => {
    const revokeBypass = vi.fn().mockResolvedValue(undefined);
    render(<PermissionsPanel session={session} feed={feed({ kind: 'ok', data: data([cliGrant('a1b2c3d4')]) })} />, { actions: { revokeBypass } });
    fireEvent.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/The request was not sent: the same action is still running/));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Revoke the rm bypass' })).not.toHaveAttribute('aria-busy', 'true');
  });
});
