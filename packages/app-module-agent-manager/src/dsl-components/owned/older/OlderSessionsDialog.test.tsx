import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OlderSession, OlderSessionsOk } from '#dsl-components/shared.js';
import { AdoptProvider } from '../handover/AdoptProvider.js';
import { DaemonStateProvider } from '../DaemonState.js';
import { OlderSessionsDialog } from './OlderSessionsDialog.js';
import { renderWithActions as render, stubFetch } from '../testActions.js';

afterEach(() => vi.unstubAllGlobals());

const OLDER = 'GET /sessions/older';
const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';

const sessionOf = (over: Partial<OlderSession>): OlderSession => ({
  sessionId: ID_A,
  cwd: '/work/shop',
  project: 'shop',
  title: 'Fix the billing bug',
  firstMessage: 'Please look at the invoice rounding',
  lastActivityAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
  sizeBytes: 2048,
  model: 'claude-sonnet-4',
  cwdExists: true,
  resumable: true,
  ...over,
});

const listOf = (rows: OlderSession[], over: Partial<OlderSessionsOk> = {}): { body: OlderSessionsOk } => ({
  body: { ok: true, days: 14, rows, total: rows.length, truncated: false, ownedUnknown: false, ownedError: null, registryProblem: null, unreadableFolders: 0, ...over },
});

function open(down = false, onClose = vi.fn()) {
  render(
    <DaemonStateProvider down={down}>
      <AdoptProvider onAdopted={vi.fn()}>
        <OlderSessionsDialog onClose={onClose} />
      </AdoptProvider>
    </DaemonStateProvider>,
  );
  return { onClose };
}

const dialog = (): Promise<HTMLElement> => screen.findByRole('dialog', { name: 'Resume a past session' });

describe('the Resume a past session dialog', () => {
  it('lists each session with its title, project, age and model, one Resume per row', async () => {
    const { calls } = stubFetch({ [OLDER]: listOf([sessionOf({}), sessionOf({ sessionId: ID_B, title: '', firstMessage: 'Add a retry', project: 'api', cwd: '/work/api' })]) });
    open();
    const found = await dialog();
    const rows = await within(found).findAllByRole('button', { name: /^Resume / });
    expect(rows).toHaveLength(2);
    expect(within(found).getByText('Fix the billing bug')).toBeInTheDocument();
    expect(within(found).getAllByText('3h ago')).toHaveLength(2);
    expect(within(found).getAllByText('claude-sonnet-4')).toHaveLength(2);
    expect(within(found).getByText('Add a retry')).toBeInTheDocument();
    expect(calls.map((call) => `${call.method} ${call.path} ${call.query}`)).toContain('GET /sessions/older days=14');
  });

  it('says in one line that a transcript has no first message, and invents nothing', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({ firstMessage: '' })]) });
    open();
    expect(await screen.findByText('No first message found in this transcript.')).toBeInTheDocument();
  });

  it('shows the session id when the transcript has no title and no first message', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({ title: '', firstMessage: '' })]) });
    open();
    expect(await screen.findByText(ID_A)).toBeInTheDocument();
  });

  it('is loading while the read runs', async () => {
    stubFetch({ [OLDER]: () => new Promise(() => undefined) });
    open();
    expect(await screen.findByText(/Reading the transcripts of the last 14 days/)).toBeInTheDocument();
  });

  it('a failed read says why and Retry reads again', async () => {
    let calls = 0;
    stubFetch({
      [OLDER]: () => {
        calls += 1;
        return calls === 1 ? { status: 502, body: { ok: false, message: 'Cannot read the projects folder. Check the permissions.', error: { code: 'x', message: 'Cannot read the projects folder', hint: 'Check the permissions.' } } } : listOf([sessionOf({})]);
      },
    });
    open();
    expect(await screen.findByText(/Cannot read the projects folder/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Fix the billing bug')).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('an empty window says so and the days control reads again for that window', async () => {
    const { calls } = stubFetch({ [OLDER]: (call) => listOf(call.query === 'days=30' ? [sessionOf({})] : [], { days: call.query === 'days=30' ? 30 : 14 }) });
    open();
    expect(await screen.findByText(/No past session in the last 14 days/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: '30 days' }));
    expect(await screen.findByText('Fix the billing bug')).toBeInTheDocument();
    expect(calls.some((call) => call.query === 'days=30')).toBe(true);
  });

  it('the search filters on title, first message and project; no hit is said and can be cleared', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({}), sessionOf({ sessionId: ID_B, title: 'Add retries', firstMessage: 'network flaky', project: 'api', cwd: '/work/api' })]) });
    open();
    await screen.findByText('Fix the billing bug');
    const search = screen.getByRole('searchbox', { name: 'Search past sessions' });
    await userEvent.type(search, 'flaky');
    expect(screen.queryByText('Fix the billing bug')).toBeNull();
    expect(screen.getByText('Add retries')).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, 'shop');
    expect(screen.getByText('Fix the billing bug')).toBeInTheDocument();
    expect(screen.queryByText('Add retries')).toBeNull();
    await userEvent.clear(search);
    await userEvent.type(search, 'zzz');
    expect(await screen.findByText(/No past session matches "zzz"/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear the search' }));
    expect(screen.getByText('Fix the billing bug')).toBeInTheDocument();
  });

  it('a truncated list says how many are shown of how many', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({})], { total: 340, truncated: true }) });
    open();
    expect(await screen.findByText(/Showing 1 of 340/)).toBeInTheDocument();
  });

  it('a session whose folder is gone has a folder missing chip and Resume off with the reason', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({ cwdExists: false, resumable: false, blockedReason: 'cwd-missing' })]) });
    open();
    expect(await screen.findByText('folder missing')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Resume / })).toBeDisabled();
  });

  it('the registry problem and the unreadable folders are warnings above the rows', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({})], { registryProblem: { code: 'registry-unreadable', message: 'The registry cannot be read', hint: 'Check ~/.claude/sessions.' }, unreadableFolders: 2 }) });
    open();
    expect(await screen.findByText(/session registry could not be read/)).toHaveTextContent('Check ~/.claude/sessions.');
    expect(screen.getByText(/2 project folders could not be listed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Resume / })).toBeEnabled();
  });

  it('an unknown daemon is said, the rows are kept and Resume stays on', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({})], { ownedUnknown: true, ownedError: { code: 'owned-failed', message: 'The daemon answered an error', hint: 'See its log.' } }) });
    open();
    expect(await screen.findByText(/The daemon could not be asked/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Resume / })).toBeEnabled();
  });

  it('daemon down: rows are listed, Resume is off, and Start the daemon is offered', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({})], { ownedUnknown: true, ownedError: { code: 'daemon-not-running', message: 'The agent-manager daemon is not running', hint: 'Start it.' } }) });
    open(true);
    expect(await screen.findByText('Fix the billing bug')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Resume / })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Start the daemon' })).toBeInTheDocument();
  });

  it('Resume closes the list and opens the adoption dialog for that session', async () => {
    stubFetch({ [OLDER]: listOf([sessionOf({})]), [`GET /owned/${ID_A}/adopt-check`]: { body: { ok: true, check: { id: ID_A, state: 'ended', cwd: '/work/shop', model: '', permissionMode: 'default', message: 'm' } } } });
    const { onClose } = open();
    await userEvent.click(await screen.findByRole('button', { name: /^Resume / }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByRole('dialog', { name: /Adopt|Resume/ })).toBeInTheDocument());
  });
});
