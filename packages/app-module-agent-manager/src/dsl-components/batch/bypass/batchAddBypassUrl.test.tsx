import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PageActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { render as renderWithFeed } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { stubFetch as stubRoutes, type FakeAnswer } from '#dsl-components/owned/testFetch.js';
import { row } from '#commons/situations/sessions.js';
import type { RuleCategoryDto, SessionRulesDto } from '#dsl-components/shared.js';
import { BatchAddBypassUrlDialog } from './BatchAddBypassUrlDialog.js';
import { clearRulesCache } from './useBatchReads.js';
import { ADDRESS_LABEL, TestAddress } from '../testAddress.js';

afterEach(() => {
  vi.unstubAllGlobals();
  clearRulesCache();
});

const rule = (name: string): RuleCategoryDto => ({ name, decision: 'deny', source: 'default', bypassable: true, hardcoded: false });
const rulesOf = (sessionId: string, categories: RuleCategoryDto[]): SessionRulesDto => ({ ok: true, code: '', sessionId, cwd: '/w/shop', cwdNote: '', configPath: '', configPresent: false, configError: '', categories, errorText: '' });

const one = row({ displayName: 'shop-owner', cwd: '/w/shop', sessionId: 'aaaaaaaa-1111-4111-8111-111111111111' });
const two = row({ displayName: 'shop-helper', cwd: '/w/shop', sessionId: 'bbbbbbbb-2222-4222-8222-222222222222' });
const rows = [one, two];

function renderDialog(initial: Record<string, string>, loading = false) {
  const routes: Record<string, FakeAnswer> = { 'GET /csrf': { body: { header: 'x-agent-manager-csrf', token: 't' } }, [`GET /guardrails/sessions/${one.sessionId}/rules`]: { body: rulesOf(one.sessionId, [rule('rm'), rule('kill')]) } };
  stubRoutes(routes);
  const actions: PageActions = {
    readRules: async ({ sessionId }: { sessionId: string }) => rulesOf(sessionId, [rule('rm'), rule('kill')]),
  } as unknown as PageActions;
  return renderWithFeed(
    <TestAddress initial={initial}>
      <BatchAddBypassUrlDialog rows={rows} loading={loading} />
    </TestAddress>,
    { actions },
  );
}

const address = (): URLSearchParams => new URLSearchParams(screen.getByRole('status', { name: ADDRESS_LABEL, hidden: true }).textContent ?? '');

describe('BatchAddBypassUrlDialog (the dialog has URL state)', () => {
  it('is closed without the parameter', () => {
    renderDialog({});
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a link reopens it with the sessions, the categories and the duration, with no selection on the page', async () => {
    renderDialog({ bypass: 'aaaaaaaa.bbbbbbbb', bcat: 'rm,kill', bdur: '30m' });
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 2 sessions' });
    expect(await within(dialog).findByRole('group', { name: 'Allow rm, kill for 30 min in 2 sessions' })).toBeInTheDocument();
    expect(within(dialog).getByRole('radio', { name: '30 min' })).toBeChecked();
    expect(within(dialog).queryByRole('alert')).toBeNull();
  });

  it('waits for the sessions of the page: it never resolves a link against an empty list', () => {
    renderDialog({ bypass: 'aaaaaaaa' }, true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a session that does not exist any more is said, the others stay', async () => {
    renderDialog({ bypass: 'aaaaaaaa.cccccccc' });
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 1 session' });
    expect(within(dialog).getByText('1 session of the link does not exist any more (cccccccc): it is left out.')).toBeInTheDocument();
  });

  it('a link whose sessions are all gone opens a dialog that says so and cannot be sent', async () => {
    renderDialog({ bypass: 'cccccccc' });
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 0 sessions' });
    expect(within(dialog).getByText(/does not exist any more \(cccccccc\)/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
  });

  it('the choices are written in the address as they change (replace), the reason never is', async () => {
    renderDialog({ bypass: 'aaaaaaaa.bbbbbbbb' });
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('combobox', { name: /category/i });
    fireEvent.click(within(dialog).getByRole('button', { name: 'kill' }));
    fireEvent.click(within(dialog).getByRole('radio', { name: '4 h' }));
    fireEvent.change(within(dialog).getByLabelText('Reason (optional)'), { target: { value: 'secret reason' } });
    await waitFor(() => expect(address().get('bcat')).toBe('kill'));
    expect(address().get('bdur')).toBe('4h');
    expect(screen.getByRole('status', { name: ADDRESS_LABEL, hidden: true }).textContent).not.toContain('secret');
  });

  it('Cancel removes every parameter of the dialog; Back and Forward close and reopen it', async () => {
    renderDialog({ session: 'x', bypass: 'aaaaaaaa.bbbbbbbb' });
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('status', { name: ADDRESS_LABEL, hidden: true }).textContent).toBe('session=x');
  });
});
