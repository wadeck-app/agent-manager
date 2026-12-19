import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { OwnedListOk, SessionsOk } from '../commons/api.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function fresh() {
  const found = scenarios.find((candidate) => candidate.id === 'owned-writes');
  if (found === undefined) {
    throw new Error("the scenario 'owned-writes' is missing");
  }
  return found.create().routes;
}

function request(id: string, body: unknown = undefined): ScenarioRequest {
  return { method: 'POST', path: '', params: { id }, query: new URLSearchParams(''), body };
}

type Table = ReturnType<typeof fresh>;

async function idOf(table: Table, name: string): Promise<string> {
  const sessions = ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;
  const found = sessions.find((candidate) => candidate.displayName === name);
  if (found === undefined) {
    throw new Error(`no row named '${name}'; rows: ${sessions.map((candidate) => candidate.displayName).join(' | ')}`);
  }
  return found.sessionId;
}

async function rowOf(table: Table, id: string) {
  const sessions = ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;
  return sessions.find((candidate) => candidate.sessionId === id);
}

async function dtoOf(table: Table, id: string) {
  return ((await table[`GET ${BASE}/owned`]!(request('s'))).body as OwnedListOk).sessions.find((candidate) => candidate.id === id);
}

// What the shell fetcher throws for a failed action: the top-level message of the body.
const messageOf = (answer: { body?: unknown }): string => (answer.body as { message: string }).message;

describe('the "owned-writes" scenario answers the writes of the owned bar and changes the data they write', () => {
  it('lists one row per case, live and ended, then the two rows that refuse', async () => {
    const table = fresh();
    const sessions = ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;
    expect(sessions.map((candidate) => candidate.displayName)).toEqual([
      'Write: live (stop, mode)',
      'Write: running (interrupt)',
      'Write: ended (resume, forget)',
      'Write: ended, old process may still run (resume asks)',
      'Refused: live (every write fails)',
      'Refused: ended (every write fails)',
    ]);
  });

  it('stop: the answer is the ended session, and the list and the daemon record say exited and resumable afterwards (the echoed id of the page action is accepted)', async () => {
    const table = fresh();
    const id = await idOf(table, 'Write: live (stop, mode)');
    const answer = await table[`POST ${BASE}/owned/:id/stop`]!(request(id, { id }));
    expect(answer.status).toBeUndefined();
    expect(answer.body).toMatchObject({ ok: true, session: { id, status: 'exited', state: 'exited', resumable: true } });
    expect(await rowOf(table, id)).toMatchObject({ alive: false, ownedState: 'exited', state: 'ended' });
    expect(await dtoOf(table, id)).toMatchObject({ status: 'exited', resumable: true });
    // Stopped: a second stop is refused, as the daemon refuses a session that is not live.
    const again = await table[`POST ${BASE}/owned/:id/stop`]!(request(id, { id }));
    expect(again.status).toBe(409);
    expect(messageOf(again)).toContain('The session is not live');
  });

  it('interrupt: the running turn ends (the row and the record are idle again)', async () => {
    const table = fresh();
    const id = await idOf(table, 'Write: running (interrupt)');
    expect(await rowOf(table, id)).toMatchObject({ ownedState: 'running' });
    expect((await table[`POST ${BASE}/owned/:id/interrupt`]!(request(id, { id }))).body).toMatchObject({ ok: true, sessionId: id, stillQueued: [] });
    expect(await rowOf(table, id)).toMatchObject({ ownedState: 'idle', alive: true });
    expect(await dtoOf(table, id)).toMatchObject({ state: 'idle' });
  });

  it('resume: an ended session is live and idle afterwards', async () => {
    const table = fresh();
    const id = await idOf(table, 'Write: ended (resume, forget)');
    const answer = await table[`POST ${BASE}/owned/:id/resume`]!(request(id, { id }));
    expect(answer.body).toMatchObject({ ok: true, session: { id, status: 'live', state: 'idle' } });
    expect(await rowOf(table, id)).toMatchObject({ alive: true, ownedState: 'idle' });
    // Live: resuming again is refused.
    expect((await table[`POST ${BASE}/owned/:id/resume`]!(request(id, { id }))).status).toBe(409);
  });

  it('resume with a leftover process: refused until the body acknowledges it, nothing changes on the refusal', async () => {
    const table = fresh();
    const id = await idOf(table, 'Write: ended, old process may still run (resume asks)');
    const refused = await table[`POST ${BASE}/owned/:id/resume`]!(request(id, { id }));
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toMatch(/pid 4321.*may still run.*acknowledge/);
    expect(await rowOf(table, id)).toMatchObject({ alive: false });
    const accepted = await table[`POST ${BASE}/owned/:id/resume`]!(request(id, { id, acknowledgeLeftover: true }));
    expect(accepted.body).toMatchObject({ ok: true, session: { id, status: 'live' } });
    // Resumed: the record no longer has the leftover pid.
    expect((await dtoOf(table, id))?.leftoverPid).toBeUndefined();
  });

  it('forget: an ended session leaves the list and the daemon record', async () => {
    const table = fresh();
    const id = await idOf(table, 'Write: ended (resume, forget)');
    expect((await table[`POST ${BASE}/owned/:id/forget`]!(request(id, { id }))).body).toEqual({ ok: true, id });
    expect(await rowOf(table, id)).toBeUndefined();
    expect(await dtoOf(table, id)).toBeUndefined();
    // Gone: the daemon no longer knows it.
    expect((await table[`POST ${BASE}/owned/:id/forget`]!(request(id, { id }))).status).toBe(404);
  });

  it('permission mode: the record says the new mode afterwards, an unknown mode is refused with the valid ones', async () => {
    const table = fresh();
    const id = await idOf(table, 'Write: live (stop, mode)');
    expect((await dtoOf(table, id))?.permissionMode).toBe('default');
    expect((await table[`POST ${BASE}/owned/:id/permission-mode`]!(request(id, { id, mode: 'acceptEdits' }))).body).toEqual({ ok: true, sessionId: id, mode: 'acceptEdits' });
    expect((await dtoOf(table, id))?.permissionMode).toBe('acceptEdits');
    const bad = await table[`POST ${BASE}/owned/:id/permission-mode`]!(request(id, { id, mode: 'yolo' }));
    expect(bad.status).toBe(400);
    expect(messageOf(bad)).toContain('acceptEdits');
    expect((await dtoOf(table, id))?.permissionMode).toBe('acceptEdits');
  });

  it('a body field the route does not know is refused as the real route refuses it (the payload of the page action stays exact)', async () => {
    const table = fresh();
    const id = await idOf(table, 'Write: live (stop, mode)');
    const stop = await table[`POST ${BASE}/owned/:id/stop`]!(request(id, { id, mode: 'plan' }));
    expect(stop.status).toBe(400);
    expect(messageOf(stop)).toContain("Unknown field(s) in the body: 'mode'");
    expect(await rowOf(table, id)).toMatchObject({ alive: true });
  });

  it('the refused rows answer every write with the daemon text (message and hint at the top level, where the shell fetcher reads it) and change nothing', async () => {
    const table = fresh();
    const live = await idOf(table, 'Refused: live (every write fails)');
    const ended = await idOf(table, 'Refused: ended (every write fails)');
    const attempts = [
      table[`POST ${BASE}/owned/:id/interrupt`]!(request(live, { id: live })),
      table[`POST ${BASE}/owned/:id/stop`]!(request(live, { id: live })),
      table[`POST ${BASE}/owned/:id/permission-mode`]!(request(live, { id: live, mode: 'plan' })),
      table[`POST ${BASE}/owned/:id/resume`]!(request(ended, { id: ended })),
      table[`POST ${BASE}/owned/:id/forget`]!(request(ended, { id: ended })),
    ];
    for (const answer of await Promise.all(attempts)) {
      expect(answer.status).toBe(409);
      expect(messageOf(answer)).toBe('The daemon refused the request (mock of a failing daemon). Retry in a moment; the refusal is the point of this row.');
      expect(answer.body).toMatchObject({ ok: false, error: { code: 'daemon-refused' } });
    }
    expect(await rowOf(table, live)).toMatchObject({ alive: true, ownedState: 'running' });
    expect(await rowOf(table, ended)).toMatchObject({ alive: false });
  });

  it('every write takes a moment (the busy state can be seen), none is held', async () => {
    const table = fresh();
    const id = await idOf(table, 'Write: live (stop, mode)');
    const answer = await table[`POST ${BASE}/owned/:id/permission-mode`]!(request(id, { id, mode: 'plan' }));
    expect(answer.delayMs).toBeGreaterThan(0);
    expect(answer.delayMs).toBeLessThan(5000);
  });

  it('the hint names every row and tells how to start again', () => {
    const found = scenarios.find((candidate) => candidate.id === 'owned-writes');
    for (const name of ['Write: live (stop, mode)', 'Write: running (interrupt)', 'Write: ended (resume, forget)', 'Write: ended, old process may still run (resume asks)', 'Refused: live', 'Refused: ended']) {
      expect(found?.hint).toContain(name);
    }
    expect(found?.hint).toMatch(/Reload the page/);
  });
});
