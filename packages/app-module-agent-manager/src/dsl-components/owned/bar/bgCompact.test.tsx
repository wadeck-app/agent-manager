import type { ReactElement } from 'react';
import { screen, within } from '@testing-library/react';
import { render as renderBase } from '#dsl-components/detail/permissions/renderWithFeed.js';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownedDto, ownedRow } from '#commons/situations/sessions.js';
import type { OwnedSessionDto } from '#dsl-components/shared.js';
import { BG_NO_INTERRUPT, OwnedBar } from './OwnedBar.js';
import { stubFetch } from '../testFetch.js';

/** The page reads `owned` at its mount (the consumers of this file do not ask at their first mount). */
const render = (ui: ReactElement, options: Parameters<typeof renderBase>[1] = {}) => renderBase(ui, { load: ['owned'], ...options });

afterEach(() => vi.unstubAllGlobals());

const ID = '11111111-1111-4111-8111-111111111111';
const JOB = 'abcd1234';
const listed = (...sessions: OwnedSessionDto[]) => ({ body: { ok: true, generatedAt: 'now', daemon: {}, sessions } });
const bgDto = (over: Partial<OwnedSessionDto> = {}) => ownedDto({ id: ID, hostKind: 'bg', jobId: JOB, attachCommand: `claude attach ${JOB}`, state: 'idle', bgState: 'done', permissionMode: 'default', ...over });
const bgRow = (over: Parameters<typeof ownedRow>[0] = {}) => ownedRow({ sessionId: ID, host: 'bg', ownedState: 'idle', ...over });

// A phone: only the max-width query matches.
function phone(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
}

function bar(row = bgRow()): void {
  render(<OwnedBar session={row} onChange={vi.fn()} onForgotten={vi.fn()} />);
}

describe('a Background session on a narrow screen: one compact row', () => {
  it('shows the command and two icon buttons in one row, and keeps the explanations behind the details toggle', async () => {
    phone();
    stubFetch({ 'GET /owned': listed(bgDto()) });
    bar();
    await screen.findByText(`claude attach ${JOB}`);
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Details' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // The separate disclosure of the wide layout does not exist: its text lives in the details.
    expect(screen.queryByRole('button', { name: /Why are Interrupt and Permission mode not available/ })).toBeNull();
    expect(screen.queryByText('Open it in a terminal')).toBeNull();
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(screen.getByRole('list', { name: 'What a background session cannot do from this page' })).getByText(BG_NO_INTERRUPT)).toBeInTheDocument();
    expect(screen.getByText('Open it in a terminal')).toBeInTheDocument();
  });

  it('a waiting session opens the details at once: what it waits on is never hidden', async () => {
    phone();
    stubFetch({ 'GET /owned': listed(bgDto({ state: 'requires_action', waitingFor: 'permission prompt', bgState: 'blocked' })) });
    bar(bgRow({ ownedState: 'requires_action' }));
    expect(await screen.findByText('Answer in a terminal: this session waits on a permission prompt')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Details' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('the wide layout keeps the card and the disclosure as they were', async () => {
    stubFetch({ 'GET /owned': listed(bgDto()) });
    bar();
    await screen.findByText(`claude attach ${JOB}`);
    expect(screen.queryByRole('button', { name: 'Details' })).toBeNull();
    expect(screen.getByRole('button', { name: /Why are Interrupt and Permission mode not available/ })).toBeInTheDocument();
  });
});
