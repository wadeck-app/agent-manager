import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { OwnedListOk, ReplyStatusOk, SessionsOk } from '../commons/api.js';
import { composerBlock } from '../dsl-components/detail/composer/composerBlock.js';
import { switchViewOf } from '../dsl-components/logic/forms/adoptSwitch.js';
import { isLiveWeb } from '../dsl-components/logic/owned.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';
// The held POST must outlast any test or any sitting of the user: more than the 2 minutes after which the page draws other pending things as unconfirmed.
const HELD_AT_LEAST_MS = 5 * 60_000;

const scenario = (): ReturnType<(typeof scenarios)[number]['create']> & { hint: string } => {
  const found = scenarios.find((candidate) => candidate.id === 'owned-actions');
  if (found === undefined) {
    throw new Error("the scenario 'owned-actions' is missing");
  }
  return { ...found.create(), hint: found.hint ?? '' };
};

function request(id: string, body: unknown = undefined): ScenarioRequest {
  return { method: 'GET', path: '', params: { id }, query: new URLSearchParams(''), body };
}

async function rowNamed(name: string) {
  const table = scenario().routes;
  const sessions = ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;
  const owned = ((await table[`GET ${BASE}/owned`]!(request('s'))).body as OwnedListOk).sessions;
  const found = sessions.find((candidate) => candidate.displayName === name);
  if (found === undefined) {
    throw new Error(`no row named '${name}'; rows: ${sessions.map((candidate) => candidate.displayName).join(' | ')}`);
  }
  return { table, session: found, dto: owned.find((candidate) => candidate.id === found.sessionId) };
}

/** A route that settles at once does not hold anything: the answer must be delayed far beyond a test or a sitting. */
function expectHeld(answer: { delayMs?: number }): void {
  expect(answer.delayMs).toBeGreaterThanOrEqual(HELD_AT_LEAST_MS);
}

describe('the "owned-actions" scenario holds an action of the header in flight', () => {
  it('lists one row per case, named by its case', async () => {
    const table = scenario().routes;
    const sessions = ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;
    expect(sessions.map((candidate) => candidate.displayName)).toEqual(['Action: hand over', 'Action: resume', 'Action: stop', 'Action: interrupt']);
  });

  it('hand over: a live Web session whose readiness is free (one click, no dialog), the switch POST never answers', async () => {
    const { table, session, dto } = await rowNamed('Action: hand over');
    expect(isLiveWeb(session)).toBe(true);
    const view = switchViewOf(session);
    expect(view).toMatchObject({ target: 'hc', readiness: 'free', needsConfirm: false });
    expect(dto?.id).toBe(session.sessionId);
    const answer = await table[`POST ${BASE}/owned/:id/switch`]!(request(session.sessionId, { target: 'hc', force: false }));
    expectHeld(answer);
  });

  it('resume: an ended resumable session (no leftover, so no dialog), the resume POST never answers', async () => {
    const { table, session, dto } = await rowNamed('Action: resume');
    expect(session.alive).toBe(false);
    expect(['exited', 'interrupted']).toContain(session.ownedState);
    expect(dto?.resumable).toBe(true);
    expect(dto?.leftoverPid).toBeUndefined();
    expectHeld(await table[`POST ${BASE}/owned/:id/resume`]!(request(session.sessionId)));
    // The composer of this row says "use Resume" until the click, and the banner replaces it during the action.
    expect(composerBlock({ alive: false, loading: false, ownedState: session.ownedState })?.text).toMatch(/offers Resume/);
    expect(composerBlock({ alive: false, loading: false, ownedState: session.ownedState, resuming: true })?.text).toBe('');
  });

  it('stop: a live session with the Stop button, the stop POST never answers (after the confirmation)', async () => {
    const { table, session } = await rowNamed('Action: stop');
    expect(session.alive).toBe(true);
    expectHeld(await table[`POST ${BASE}/owned/:id/stop`]!(request(session.sessionId)));
  });

  it('interrupt: a live Web session whose turn runs (the Interrupt button), the interrupt POST never answers', async () => {
    const { table, session } = await rowNamed('Action: interrupt');
    expect(isLiveWeb(session)).toBe(true);
    expect(session.ownedState).toBe('running');
    expectHeld(await table[`POST ${BASE}/owned/:id/interrupt`]!(request(session.sessionId)));
  });

  it('every live row answers the reply status at once and with an available transport, so Send is not blocked by "checking"', async () => {
    for (const name of ['Action: hand over', 'Action: stop', 'Action: interrupt']) {
      const { table, session } = await rowNamed(name);
      const answer = await table[`GET ${BASE}/sessions/:id/reply/status`]!(request(session.sessionId));
      expect(answer.delayMs).toBeUndefined();
      const status = answer.body as ReplyStatusOk;
      expect(composerBlock({ alive: session.alive, loading: false, status, ownedState: session.ownedState })).toBeUndefined();
    }
  });

  it('the hint says per row which header button to click and what to see', () => {
    const { hint } = scenario();
    for (const name of ['Action: hand over', 'Action: resume', 'Action: stop', 'Action: interrupt']) {
      expect(hint).toContain(`"${name}"`);
    }
    expect(hint).toMatch(/Resuming the session/);
    expect(hint).toMatch(/Send disabled/);
    // The field is typable during every action but a resume, where it is disabled: the hint says so.
    expect(hint).toMatch(/disabled until the resume is done/);
    expect(hint).not.toMatch(/use Resume in the header above/);
    expect(hint).toMatch(/reload/i);
  });
});
