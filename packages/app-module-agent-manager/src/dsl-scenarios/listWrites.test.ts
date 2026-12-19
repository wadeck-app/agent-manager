import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { CustomGroupDto, SessionRowDto, SessionsOk } from '../commons/api.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function fresh() {
  const found = scenarios.find((candidate) => candidate.id === 'list-writes');
  if (found === undefined) {
    throw new Error("the scenario 'list-writes' is missing");
  }
  return found.create().routes;
}

function request(params: Record<string, string>, body: unknown = undefined): ScenarioRequest {
  return { method: 'POST', path: '', params, query: new URLSearchParams(''), body };
}

type Table = ReturnType<typeof fresh>;

const listOf = async (table: Table): Promise<SessionsOk> => (await table[`GET ${BASE}/sessions`]!(request({ id: 's' }))).body as SessionsOk;
const rowNamed = async (table: Table, name: string): Promise<SessionRowDto> => {
  const found = (await listOf(table)).sessions.find((candidate) => candidate.displayName === name);
  if (found === undefined) {
    throw new Error(`no row named '${name}'`);
  }
  return found;
};
const groupsOf = async (table: Table): Promise<CustomGroupDto[]> => (await listOf(table)).customGroups;
// What the shell fetcher throws for a failed action: the top-level message of the body.
const messageOf = (answer: { body?: unknown }): string => (answer.body as { message: string }).message;

const PIN = `POST ${BASE}/sessions/:id/pin`;
const SEEN = `POST ${BASE}/sessions/:id/seen`;
const MARKS = `POST ${BASE}/sessions/:id/marks`;
const MOVE = `POST ${BASE}/sessions/:id/group`;
const CREATE = `POST ${BASE}/groups`;
const ORDER = `POST ${BASE}/groups/order`;
const UPDATE = `POST ${BASE}/groups/:id`;
const DELETE = `POST ${BASE}/groups/:id/delete`;

const ONE = 'List: one';
const TWO = 'List: two';
const THREE = 'List: three';
const DONE = 'List: done (not seen)';
const REFUSED = 'List: refused (every write fails)';

/** The id of the group just created. */
async function createGroup(table: Table, name: string, color?: string): Promise<string> {
  const answer = await table[CREATE]!(request({}, color === undefined ? { name } : { name, color }));
  expect(answer.status ?? 200, JSON.stringify(answer.body)).toBe(200);
  return (answer.body as { group: CustomGroupDto }).group.id;
}

describe('the "list-writes" scenario answers the pin, seen, marks and custom group writes and changes the list they write', () => {
  it('starts with five rows (one finished and not seen, one that refuses every write) and no group', async () => {
    const table = fresh();
    const list = await listOf(table);
    expect(list.sessions.map((candidate) => candidate.displayName)).toEqual([ONE, TWO, THREE, DONE, REFUSED]);
    expect(list.customGroups).toEqual([]);
    expect(await rowNamed(table, DONE)).toMatchObject({ state: 'done', seen: false });
  });

  it('pin: the row is pinned in the order of the pins and unpinned again (the echoed sessionId of the page action is accepted)', async () => {
    const table = fresh();
    const one = await rowNamed(table, ONE);
    const two = await rowNamed(table, TWO);
    const answer = await table[PIN]!(request({ id: one.sessionId }, { sessionId: one.sessionId, pinned: true }));
    expect(answer.body).toMatchObject({ ok: true, sessionId: one.sessionId, pinned: true, pinnedCount: 1 });
    await table[PIN]!(request({ id: two.sessionId }, { sessionId: two.sessionId, pinned: true }));
    expect(await rowNamed(table, ONE)).toMatchObject({ pinned: true, pinOrder: 0 });
    expect(await rowNamed(table, TWO)).toMatchObject({ pinned: true, pinOrder: 1 });
    await table[PIN]!(request({ id: one.sessionId }, { sessionId: one.sessionId, pinned: false }));
    expect(await rowNamed(table, ONE)).toMatchObject({ pinned: false, pinOrder: -1 });
    expect(await rowNamed(table, TWO)).toMatchObject({ pinned: true, pinOrder: 0 });
  });

  it('pin: a body that is not {pinned: boolean} is refused with the top-level message, and nothing is pinned', async () => {
    const table = fresh();
    const one = await rowNamed(table, ONE);
    const text = await table[PIN]!(request({ id: one.sessionId }, { sessionId: one.sessionId, pinned: 'yes' }));
    expect(text.status).toBe(400);
    expect(messageOf(text)).toContain('pinned');
    const extra = await table[PIN]!(request({ id: one.sessionId }, { sessionId: one.sessionId, pinned: true, order: 3 }));
    expect(extra.status).toBe(400);
    expect(messageOf(extra)).toContain("'order'");
    expect(await rowNamed(table, ONE)).toMatchObject({ pinned: false });
  });

  it('seen: a finished session goes back to idle and counts as seen; the echoed sessionId is accepted, any other field is refused', async () => {
    const table = fresh();
    const done = await rowNamed(table, DONE);
    const extra = await table[SEEN]!(request({ id: done.sessionId }, { sessionId: done.sessionId, at: 1 }));
    expect(extra.status).toBe(400);
    expect(await rowNamed(table, DONE)).toMatchObject({ state: 'done', seen: false });
    const answer = await table[SEEN]!(request({ id: done.sessionId }, { sessionId: done.sessionId }));
    expect(answer.body).toMatchObject({ ok: true, sessionId: done.sessionId });
    expect(await rowNamed(table, DONE)).toMatchObject({ state: 'idle', seen: true });
  });

  it('marks: the flag and the unread mark show on the row, a field left out keeps its value, an empty or non-boolean body is refused', async () => {
    const table = fresh();
    const one = await rowNamed(table, ONE);
    const params = { id: one.sessionId };
    expect((await table[MARKS]!(request(params, { sessionId: one.sessionId, flag: true }))).body).toMatchObject({ ok: true, flag: true, unread: false });
    expect((await table[MARKS]!(request(params, { sessionId: one.sessionId, unread: true }))).body).toMatchObject({ ok: true, flag: true, unread: true });
    expect(await rowNamed(table, ONE)).toMatchObject({ flagged: true, unread: true });
    await table[MARKS]!(request(params, { sessionId: one.sessionId, flag: false, unread: false }));
    expect(await rowNamed(table, ONE)).toMatchObject({ flagged: false, unread: false });
    const empty = await table[MARKS]!(request(params, { sessionId: one.sessionId }));
    expect(empty.status).toBe(400);
    expect(messageOf(empty)).toContain('no mark');
    const text = await table[MARKS]!(request(params, { sessionId: one.sessionId, flag: 'yes' }));
    expect(text.status).toBe(400);
    expect(messageOf(text)).toContain('flag');
  });

  it('groups: create, rename and collapse, reorder (exactly the current groups), delete', async () => {
    const table = fresh();
    const backend = await createGroup(table, 'Backend', 'blue');
    const frontend = await createGroup(table, 'Frontend');
    expect((await groupsOf(table)).map((group) => [group.name, group.color, group.order])).toEqual([
      ['Backend', 'blue', 0],
      ['Frontend', null, 1],
    ]);
    const renamed = await table[UPDATE]!(request({ id: backend }, { id: backend, name: 'Services', collapsed: true }));
    expect(renamed.body).toMatchObject({ ok: true, group: { id: backend, name: 'Services', collapsed: true } });
    expect((await groupsOf(table)).find((group) => group.id === backend)).toMatchObject({ name: 'Services', collapsed: true });
    expect((await table[ORDER]!(request({}, { ids: [frontend, backend] }))).body).toEqual({ ok: true, ids: [frontend, backend] });
    expect((await groupsOf(table)).map((group) => [group.name, group.order])).toEqual([
      ['Frontend', 0],
      ['Services', 1],
    ]);
    const stale = await table[ORDER]!(request({}, { ids: [frontend] }));
    expect(stale.status).toBe(409);
    expect(messageOf(stale)).toContain('exactly the current groups');
    expect((await table[DELETE]!(request({ id: frontend }, { id: frontend }))).body).toMatchObject({ ok: true, id: frontend, ungrouped: 0 });
    expect((await groupsOf(table)).map((group) => group.name)).toEqual(['Services']);
  });

  it('groups: a refused name, an unknown field, an unknown group and a full list are refused with the top-level message, and nothing changes', async () => {
    const table = fresh();
    const empty = await table[CREATE]!(request({}, { name: '   ' }));
    expect(empty.status).toBe(400);
    expect(messageOf(empty)).toContain('empty');
    const extra = await table[CREATE]!(request({}, { name: 'Backend', order: 3 }));
    expect(extra.status).toBe(400);
    expect(messageOf(extra)).toContain("'order'");
    const full = await table[CREATE]!(request({}, { name: 'Full' }));
    expect(full.status).toBe(409);
    expect(messageOf(full)).toContain('Too many groups');
    const missing = await table[UPDATE]!(request({ id: 'nope' }, { id: 'nope', name: 'x' }));
    expect(missing.status).toBe(404);
    expect(messageOf(missing)).toContain('No group nope');
    expect(await groupsOf(table)).toEqual([]);
  });

  it('move: a session goes into a group at the end or before a member, and out with a null group; the members keep their order on the rows', async () => {
    const table = fresh();
    const group = await createGroup(table, 'Backend');
    const one = await rowNamed(table, ONE);
    const two = await rowNamed(table, TWO);
    const three = await rowNamed(table, THREE);
    const moveTo = (row: SessionRowDto, body: Record<string, unknown>) => table[MOVE]!(request({ id: row.sessionId }, { sessionId: row.sessionId, ...body }));
    expect((await moveTo(one, { groupId: group })).body).toMatchObject({ ok: true, groupId: group, beforeSessionId: null });
    await moveTo(two, { groupId: group });
    await moveTo(three, { groupId: group, beforeSessionId: one.sessionId });
    const members = (await listOf(table)).sessions.filter((candidate) => candidate.customGroupId === group).sort((a, b) => a.customGroupOrder - b.customGroupOrder);
    expect(members.map((candidate) => candidate.displayName)).toEqual([THREE, ONE, TWO]);
    await moveTo(one, { groupId: null });
    expect(await rowNamed(table, ONE)).toMatchObject({ customGroupId: null, customGroupOrder: -1 });
    expect((await listOf(table)).sessions.filter((candidate) => candidate.customGroupId === group).map((candidate) => candidate.displayName).sort()).toEqual([THREE, TWO].sort());
  });

  it('move: a missing groupId, an unknown group, a position in no group, the session itself and a non-member are refused, and the rows stay as they were', async () => {
    const table = fresh();
    const group = await createGroup(table, 'Backend');
    const one = await rowNamed(table, ONE);
    const two = await rowNamed(table, TWO);
    const moveTo = (row: SessionRowDto, body: Record<string, unknown>) => table[MOVE]!(request({ id: row.sessionId }, { sessionId: row.sessionId, ...body }));
    expect((await moveTo(one, {})).status).toBe(400);
    expect((await moveTo(one, { groupId: 'nope' })).status).toBe(404);
    expect((await moveTo(one, { groupId: null, beforeSessionId: two.sessionId })).status).toBe(400);
    expect((await moveTo(one, { groupId: group, beforeSessionId: one.sessionId })).status).toBe(400);
    const stale = await moveTo(one, { groupId: group, beforeSessionId: two.sessionId });
    expect(stale.status).toBe(409);
    expect(messageOf(stale)).toContain('is not in the group');
    expect(await rowNamed(table, ONE)).toMatchObject({ customGroupId: null });
  });

  it('delete: the members of the group become ungrouped', async () => {
    const table = fresh();
    const group = await createGroup(table, 'Backend');
    const one = await rowNamed(table, ONE);
    await table[MOVE]!(request({ id: one.sessionId }, { sessionId: one.sessionId, groupId: group }));
    expect((await table[DELETE]!(request({ id: group }, { id: group }))).body).toMatchObject({ ok: true, id: group, ungrouped: 1 });
    expect(await rowNamed(table, ONE)).toMatchObject({ customGroupId: null, customGroupOrder: -1 });
  });

  it('the refused row answers every session write with the text of the state file (message and hint at the top level) and changes nothing', async () => {
    const table = fresh();
    const refused = await rowNamed(table, REFUSED);
    const params = { id: refused.sessionId };
    const group = await createGroup(table, 'Backend');
    const attempts = [
      await table[PIN]!(request(params, { sessionId: refused.sessionId, pinned: true })),
      await table[SEEN]!(request(params, { sessionId: refused.sessionId })),
      await table[MARKS]!(request(params, { sessionId: refused.sessionId, flag: true })),
      await table[MOVE]!(request(params, { sessionId: refused.sessionId, groupId: group })),
    ];
    for (const answer of attempts) {
      expect(answer.status).toBe(500);
      expect(messageOf(answer)).toMatch(/agents-user-state\.json.*(Check|Fix)/);
    }
    expect(await rowNamed(table, REFUSED)).toMatchObject({ pinned: false, flagged: false, customGroupId: null });
  });
});
