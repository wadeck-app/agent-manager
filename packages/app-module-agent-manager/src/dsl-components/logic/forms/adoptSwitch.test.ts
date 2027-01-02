import { describe, expect, it } from 'vitest';
import type { AdoptReadinessDto } from '#dsl-components/shared.js';
import { applyOwnedDto } from '../owned.js';
import { moveTipRows, switchViewOf } from './adoptSwitch.js';
import { ownedDto, ownedRow, row } from '#commons/situations/sessions.js';

/** What the button of a session says and how it looks (#71): the readiness is the colour AND the words, never the colour alone. */

const FREE: AdoptReadinessDto = { state: 'free', reasons: [] };

describe('switchViewOf: where the action exists', () => {
  it('a discovered session, a background session and an ended one have none', () => {
    expect(switchViewOf(row())).toBeUndefined();
    expect(switchViewOf(ownedRow({ host: 'bg', ownedState: 'idle' }))).toBeUndefined();
    expect(switchViewOf(ownedRow({ ownedState: 'exited', alive: false }))).toBeUndefined();
    expect(switchViewOf(ownedRow({ ownedState: 'interrupted', alive: false }))).toBeUndefined();
    expect(switchViewOf(ownedRow({ host: 'hc', ownedState: 'unobserved', alive: false }))).toBeUndefined();
  });

  it('a live Web session is handed over to herdr-core, a live terminal session to Web', () => {
    expect(switchViewOf(ownedRow({ adoptReadiness: FREE }))).toMatchObject({ target: 'hc', label: 'Hand over to Terminal' });
    expect(switchViewOf(ownedRow({ host: 'hc', ownedState: 'unobserved', alive: true, adoptReadiness: FREE }))).toMatchObject({ target: 'stream-json', label: 'Hand over to Web' });
  });
});

describe('switchViewOf: the readiness is the look and the words', () => {
  it('free: neutral, no confirmation, the title says nothing runs', () => {
    expect(switchViewOf(ownedRow({ adoptReadiness: FREE }))).toMatchObject({ readiness: 'free', tone: 'neutral', needsConfirm: false, reasons: [], title: 'Nothing is running. The conversation is handed over as it is.\nThe folder must be trusted by Claude Code (open claude in it once).' });
  });

  it('busy: warning, confirmation, the label counts what is interrupted and the reasons are kept', () => {
    const reasons = ['A turn is running: its partial answer is lost', 'Tool Bash `node wait.mjs` is running: its process may keep running unseen after the stop'];
    const view = switchViewOf(ownedRow({ adoptReadiness: { state: 'busy', reasons } }));
    expect(view).toMatchObject({ readiness: 'busy', tone: 'warning', needsConfirm: true, label: 'Hand over to Terminal (interrupts 2 running items)', reasons });
    expect(view?.title).toContain('node wait.mjs');
    expect(switchViewOf(ownedRow({ adoptReadiness: { state: 'busy', reasons: ['one thing'] } }))?.label).toBe('Hand over to Terminal (interrupts 1 running item)');
  });

  it('unknown: warning too (never free), and it says it cannot tell', () => {
    const view = switchViewOf(ownedRow({ host: 'hc', ownedState: 'unobserved', alive: true, adoptReadiness: { state: 'unknown', reasons: ['Cannot tell whether something is running (no transcript yet). Treated as busy.'] } }));
    expect(view).toMatchObject({ readiness: 'unknown', tone: 'warning', needsConfirm: true, label: 'Hand over to Web (cannot tell what runs)' });
  });

  it('unknown because the session is still settling: the label and the tooltip say to wait a few seconds and try again', () => {
    const reasons = ['Cannot tell whether something is running (the session went idle 0.4 s ago and is still settling). Treated as busy.'];
    const view = switchViewOf(ownedRow({ adoptReadiness: { state: 'unknown', reasons } }));
    expect(view).toMatchObject({ settling: true, label: 'Hand over to Terminal (just finished a turn: wait a few seconds and try again)' });
    expect(view?.title).toContain('Wait a few seconds and try again.');
    expect(switchViewOf(ownedRow({ adoptReadiness: { state: 'unknown', reasons: ['Cannot tell whether something is running (no transcript yet). Treated as busy.'] } }))?.settling).toBe(false);
  });

  it('says what is needed beforehand: a trusted folder for Terminal, and nothing about a first message (a session with no transcript is started fresh)', () => {
    expect(switchViewOf(ownedRow({ adoptReadiness: FREE }))?.needs).toEqual(['The folder must be trusted by Claude Code (open claude in it once).']);
    expect(switchViewOf(ownedRow({ host: 'hc', ownedState: 'unobserved', alive: true, adoptReadiness: FREE }))?.needs).toEqual([]);
    const fresh = switchViewOf(ownedRow({ activityNote: 'No transcript yet', adoptReadiness: FREE }));
    expect(fresh?.needs).toEqual(['The folder must be trusted by Claude Code (open claude in it once).']);
    expect(fresh?.title).not.toContain('first message');
  });

  it('a row with no readiness (an older module) is unknown with a reason, never free', () => {
    const view = switchViewOf({ ...ownedRow(), adoptReadiness: undefined } as never);
    expect(view).toMatchObject({ readiness: 'unknown', tone: 'warning', needsConfirm: true });
    expect(view?.reasons[0]).toMatch(/no readiness/i);
  });
});

describe('applyOwnedDto after a switch', () => {
  it('takes the new host from the daemon and does not keep the old readiness (it is read again at the next refresh)', () => {
    const moved = applyOwnedDto(ownedRow({ adoptReadiness: FREE }), ownedDto({ hostKind: 'hc', state: 'unobserved' }));
    expect(moved.host).toBe('hc');
    expect(moved.adoptReadiness.state).toBe('unknown');
    expect(moved.adoptReadiness.reasons[0]).toMatch(/just handed over/i);
  });

  it('leaves the readiness alone when the host did not change (a stop, a resume)', () => {
    const same = applyOwnedDto(ownedRow({ adoptReadiness: FREE }), ownedDto({ state: 'idle' }));
    expect(same.adoptReadiness).toEqual(FREE);
  });
});

describe('switchViewOf: starting a stopped session whose last move failed (#71 recovery)', () => {
  const FAILURE = { at: 1, target: 'hc' as const, reason: 'hc run refused (busy)' };

  it('offers "Start on <target>" for a stopped Web record, amber, with the failure in the title, and no confirmation', () => {
    const view = switchViewOf(ownedRow({ host: 'stream-json', ownedState: 'exited', alive: false, switchFailure: FAILURE }));
    expect(view).toMatchObject({ target: 'hc', label: 'Start on Terminal', tone: 'warning', needsConfirm: false, recovery: true });
    expect(view?.title).toContain('hc run refused (busy)');
  });

  it('offers it for a stopped hc record too (the one that was moved to Web and did not start)', () => {
    const view = switchViewOf(ownedRow({ host: 'hc', ownedState: 'unobserved', alive: false, switchFailure: { ...FAILURE, target: 'stream-json' } }));
    expect(view).toMatchObject({ target: 'stream-json', label: 'Start on Web', recovery: true });
  });

  it('a stopped record with no failure, and a background one, still have no action', () => {
    expect(switchViewOf(ownedRow({ host: 'stream-json', ownedState: 'exited', alive: false }))).toBeUndefined();
    expect(switchViewOf(ownedRow({ host: 'bg', ownedState: 'exited', alive: false, switchFailure: FAILURE }))).toBeUndefined();
  });

  it('applyOwnedDto keeps the failure of the daemon and drops it once the session runs again', () => {
    const stopped = applyOwnedDto(ownedRow({ host: 'stream-json' }), ownedDto({ status: 'exited', state: 'exited', switchFailure: FAILURE }));
    expect(stopped.switchFailure).toEqual(FAILURE);
    const running = applyOwnedDto(stopped, ownedDto({ status: 'live', state: 'idle' }));
    expect(running.switchFailure).toBeUndefined();
  });
});

describe('the hand-over tooltip rows and the readiness of a row without one', () => {
  const BUSY: AdoptReadinessDto = { state: 'busy', reasons: ['A turn is running: its partial answer is lost', 'Tool Bash `node wait.mjs` is running: its process may keep running', 'Tool Bash `node other.mjs` is running', '1 queued message not yet absorbed: they stay as unanswered lines'] };

  it('one short row per kind of thing that is interrupted, with its count, never the whole reasons', () => {
    expect(moveTipRows(BUSY.reasons)).toEqual([
      { label: 'A turn is running', value: '1' },
      { label: 'Tools and background tasks', value: '2' },
      { label: 'Queued messages', value: '1' },
    ]);
    expect(moveTipRows([])).toEqual([]);
  });

  it('a row of an older module without readiness is unknown, never free', () => {
    const old = { ...ownedRow(), adoptReadiness: undefined } as unknown as ReturnType<typeof ownedRow>;
    expect(switchViewOf(old)).toMatchObject({ readiness: 'unknown', needsConfirm: true });
  });

  it('the words are hand-over, never "move" (a move reads as drag and drop)', () => {
    const views = [switchViewOf(ownedRow({ adoptReadiness: FREE })), switchViewOf(ownedRow({ adoptReadiness: BUSY })), switchViewOf(ownedRow({ host: 'hc', ownedState: 'unobserved', alive: true, adoptReadiness: FREE }))];
    for (const view of views) {
      expect(view?.label).toMatch(/^Hand over to (Terminal|Web)/);
      expect(`${view?.label} ${view?.title}`).not.toMatch(/\bmove/i);
    }
  });
});
