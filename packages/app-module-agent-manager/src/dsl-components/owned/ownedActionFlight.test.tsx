import { screen, waitFor, within } from '@testing-library/react';
import { render } from '../detail/permissions/renderWithFeed.js';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Composer } from '../detail/composer/Composer.js';
import { statusFixture } from '../detail/composer/fixtures.js';
import { ownedDto, ownedRow } from '../logic/fixtures.js';
import { applyOwnedDto } from '../logic/owned.js';
import type { AdoptReadinessDto, SessionRowDto } from '../shared.js';
import { OWNED_ACTION_TEXT, OwnedActionProvider } from './OwnedAction.js';
import { OwnedBar } from './OwnedBar.js';
import { stubFetch } from './testFetch.js';

afterEach(() => vi.unstubAllGlobals());

const ID = '11111111-1111-4111-8111-111111111111';
const FREE: AdoptReadinessDto = { state: 'free', reasons: [] };
const dto = (extra: Record<string, unknown> = {}) => ownedDto({ id: ID, ...extra });
const LIST = { 'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [dto()] } }, [`GET /sessions/${ID}/reply/status`]: { body: statusFixture() } };

function gate() {
  let release: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release: () => release() };
}

function page(overrides: Parameters<typeof ownedRow>[0]) {
  const session = ownedRow({ sessionId: ID, ...overrides });
  render(
    <OwnedActionProvider>
      <OwnedBar session={session} onChange={vi.fn()} onForgotten={vi.fn()} />
      <Composer session={session} />
    </OwnedActionProvider>,
  );
}

const banner = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-owned-action-banner]');
// hidden: true, because the confirm dialog of dsl-ui 498+ (Radix) makes the page behind it inert for the accessibility tree while it is open.
const send = (): HTMLElement => screen.getByRole('button', { name: 'Send', hidden: true });

describe('the composer while the header runs an action', () => {
  it('hand-over: banner, Send off, field on, then everything back after success', async () => {
    const g = gate();
    stubFetch({
      ...LIST,
      [`POST /owned/${ID}/switch`]: async () => {
        await g.wait;
        return { body: { ok: true, session: dto({ hostKind: 'hc', state: 'unobserved', hcAddress: 't7' }), from: 'stream-json', to: 'hc', forced: false, readiness: FREE, notes: [] } };
      },
    });
    page({ adoptReadiness: FREE });
    const box = screen.getByRole<HTMLTextAreaElement>('textbox');
    await waitFor(() => expect(send()).toBeEnabled());
    await userEvent.type(box, 'draft');
    await userEvent.click(document.querySelector('[data-adopt-button] button') as HTMLElement);
    await waitFor(() => expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT['handover-terminal']));
    expect(send()).toBeDisabled();
    expect(box).toBeEnabled();
    await userEvent.type(box, ' more');
    expect(box).toHaveValue('draft more');
    g.release();
    await waitFor(() => expect(banner()).toBeNull());
    expect(send()).toBeEnabled();
    expect(box).toHaveValue('draft more');
  });

  it('hand-over that fails: the banner goes, Send is back, the error stays under the buttons', async () => {
    stubFetch({ ...LIST, [`POST /owned/${ID}/switch`]: { status: 500, body: { ok: false, error: { code: 'boom', message: 'The daemon refused the switch', hint: 'Look at the daemon log' } } } });
    page({ adoptReadiness: FREE });
    await waitFor(() => expect(send()).toBeEnabled());
    await userEvent.click(document.querySelector('[data-adopt-button] button') as HTMLElement);
    expect(await screen.findByText(/refused the switch/)).toBeInTheDocument();
    expect(banner()).toBeNull();
    expect(send()).toBeEnabled();
  });

  it('stop: the banner names the stop and goes when it ends', async () => {
    const g = gate();
    stubFetch({
      ...LIST,
      [`POST /owned/${ID}/stop`]: async () => {
        await g.wait;
        return { body: { ok: true, session: dto({ state: 'exited' }) } };
      },
    });
    page({});
    await waitFor(() => expect(send()).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stop the session' }));
    await waitFor(() => expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT.stop));
    expect(send()).toBeDisabled();
    g.release();
    await waitFor(() => expect(banner()).toBeNull());
  });

  it('interrupt: the banner names the interrupt, and a failure removes it', async () => {
    const g = gate();
    stubFetch({
      ...LIST,
      [`POST /owned/${ID}/interrupt`]: async () => {
        await g.wait;
        return { status: 500, body: { ok: false, error: { code: 'boom', message: 'no turn', hint: 'none' } } };
      },
    });
    page({ ownedState: 'running' });
    await waitFor(() => expect(send()).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Interrupt' }));
    await waitFor(() => expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT.interrupt));
    expect(send()).toBeDisabled();
    g.release();
    await waitFor(() => expect(banner()).toBeNull());
  });

  it('resume: the banner names the resume', async () => {
    const g = gate();
    stubFetch({
      ...LIST,
      'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [dto({ state: 'exited', resumable: true })] } },
      [`GET /owned/${ID}`]: { body: { ok: true, session: dto({ state: 'exited', resumable: true }) } },
      [`POST /owned/${ID}/resume`]: async () => {
        await g.wait;
        return { body: { ok: true, session: dto() } };
      },
    });
    page({ ownedState: 'exited', alive: false });
    await userEvent.click(await screen.findByRole('button', { name: /Resume/ }));
    await waitFor(() => expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT.resume));
    g.release();
    await waitFor(() => expect(banner()).toBeNull());
  });
});

// The page: the row lives in state, the answer of Stop or Resume is applied to it (as the workspace does with onChange), and every committed frame is
// recorded, so a gap between "the action ended" and "the row shows the result" would be a frame in the list.
describe('no gap between the end of the action and the row showing the result', () => {
  interface Frame {
    banner: boolean;
    sendEnabled: boolean;
    text: string;
  }
  let frames: Frame[] = [];
  let observer: MutationObserver | undefined;

  function Live({ initial }: { initial: SessionRowDto }) {
    const [session, setSession] = useState(initial);
    return (
      <OwnedActionProvider>
        <OwnedBar session={session} onChange={(change) => (change.kind === 'updated' ? setSession((previous) => applyOwnedDto(previous, change.session)) : undefined)} onForgotten={vi.fn()} />
        <Composer session={session} />
      </OwnedActionProvider>
    );
  }

  function record(): void {
    frames = [];
    observer = new MutationObserver(() => {
      const composer = document.querySelector('[data-composer]');
      const button = screen.queryByRole('button', { name: 'Send' });
      frames.push({ banner: banner() !== null, sendEnabled: button !== null && !(button as HTMLButtonElement).disabled && button.getAttribute('aria-disabled') !== 'true', text: composer?.textContent ?? '' });
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  }

  afterEach(() => observer?.disconnect());

  it('stop: Send never comes back on between the end of the request and the stopped row', async () => {
    const g = gate();
    stubFetch({
      ...LIST,
      [`POST /owned/${ID}/stop`]: async () => {
        await g.wait;
        return { body: { ok: true, session: dto({ state: 'exited', status: 'exited' }) } };
      },
    });
    render(<Live initial={ownedRow({ sessionId: ID })} />);
    await waitFor(() => expect(send()).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Stop the session' }));
    await waitFor(() => expect(banner()).not.toBeNull());
    record();
    g.release();
    await waitFor(() => expect(screen.getByRole('textbox')).toBeDisabled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(frames.length).toBeGreaterThan(0);
    expect(frames.filter((frame) => !frame.banner && frame.sendEnabled)).toEqual([]);
  });

  it('resume: the composer never says again that the session is not running or has ended once the action ended', async () => {
    const g = gate();
    let alive = false;
    stubFetch({
      ...LIST,
      'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [dto({ state: 'exited', resumable: true })] } },
      [`GET /sessions/${ID}/reply/status`]: () => ({ body: statusFixture({ sessionAlive: alive }) }),
      [`POST /owned/${ID}/resume`]: async () => {
        await g.wait;
        alive = true;
        return { body: { ok: true, session: dto() } };
      },
    });
    render(<Live initial={ownedRow({ sessionId: ID, ownedState: 'exited', alive: false })} />);
    await userEvent.click(await screen.findByRole('button', { name: /Resume/ }));
    await waitFor(() => expect(banner()).not.toBeNull());
    record();
    g.release();
    await waitFor(() => expect(send()).toBeEnabled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    const bad = frames.filter((frame) => !frame.banner && /not running|has ended/.test(frame.text));
    expect(bad.map((frame) => frame.text)).toEqual([]);
  });
});
