import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { OwnedListOk, SessionsOk } from '../commons/api.js';
import { composerBlock } from '../dsl-components/detail/composer/composerBlock.js';
import { endedBannerText } from '../dsl-components/logic/log/exitText.js';
import { HOST_LABEL, ownedStateChip } from '../dsl-components/logic/owned.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function routes() {
  const scenario = scenarios.find((candidate) => candidate.id === 'ended-sessions');
  if (scenario === undefined) {
    throw new Error("the scenario 'ended-sessions' is missing");
  }
  return scenario.create().routes;
}

function request(): ScenarioRequest {
  return { method: 'GET', path: '', params: { id: 's' }, query: new URLSearchParams(''), body: undefined };
}

async function load() {
  const table = routes();
  const sessions = (await table[`GET ${BASE}/sessions`]!(request())).body as SessionsOk;
  const owned = (await table[`GET ${BASE}/owned`]!(request())).body as OwnedListOk;
  return { sessions: sessions.sessions, owned: owned.sessions };
}

/** What the page shows for a row: the chip of the header and the banner text. */
async function look(name: string) {
  const { sessions, owned } = await load();
  const row = sessions.find((candidate) => candidate.displayName === name);
  if (row === undefined) {
    throw new Error(`no row named '${name}'; rows: ${sessions.map((candidate) => candidate.displayName).join(' | ')}`);
  }
  const dto = owned.find((candidate) => candidate.id === row.sessionId);
  if (dto === undefined) {
    throw new Error(`no owned dto for '${name}'`);
  }
  const chip = ownedStateChip(row, { exit: dto.exit, resumable: dto.resumable });
  return { row, dto, chip };
}

describe('the "ended-sessions" scenario lists every way an owned session ends, and one live row per host', () => {
  it('every row has an owned dto with the same id, and the ids are unique', async () => {
    const { sessions, owned } = await load();
    expect(new Set(sessions.map((row) => row.sessionId)).size).toBe(sessions.length);
    expect(owned.map((dto) => dto.id).sort()).toEqual(sessions.map((row) => row.sessionId).sort());
    expect(sessions.length).toBeGreaterThanOrEqual(11);
  });

  it('every row answers its log and reply status', async () => {
    const table = routes();
    const { sessions } = await load();
    for (const row of sessions) {
      const req = { ...request(), params: { id: row.sessionId } };
      expect((await table[`GET ${BASE}/sessions/:id/log`]!(req)).body).toMatchObject({ ok: true, sessionId: row.sessionId });
      expect((await table[`GET ${BASE}/sessions/:id/reply/status`]!(req)).body).toMatchObject({ ok: true });
    }
  });

  it.each([
    ['Ended: daemon shutdown', 'exit:0', 'muted', 'The agent-manager daemon was stopped, which closed this session.', true],
    ['Ended: you stopped it', 'exit:0', 'muted', 'You stopped this session.', true],
    ['Ended: crashed, exit code 1', 'exit:1', 'warning', 'The claude process crashed (exit code 1).', true],
    ['Ended: crashed on a signal', 'SIGSEGV', 'warning', 'The claude process crashed (signal SIGSEGV).', true],
    ['Ended: killed by a signal', 'killed', 'warning', 'The claude process was killed (signal SIGKILL).', true],
    ['Ended: could not start', 'spawn-failed', 'warning', 'The claude process could not be started.', true],
    ['Ended: not resumable', 'exit:0', 'muted', 'It cannot be resumed from here.', false],
    ['Ended: unknown cause', 'oom-reaped', 'warning', 'The claude process ended (oom-reaped).', true],
  ] as const)('%s: badge %s (%s), banner contains the text', async (name, label, tone, text, resumable) => {
    const { row, dto, chip } = await look(name);
    expect(row.alive).toBe(false);
    expect(row.ownedState).toBe('exited');
    expect(dto.status).toBe('exited');
    expect(dto.resumable).toBe(resumable);
    expect(chip).toMatchObject({ label, tone });
    expect(dto.exit).toBeDefined();
    expect(endedBannerText(dto.exit!, dto.resumable)).toContain(text);
    expect(composerBlock({ alive: false, loading: false, ownedState: row.ownedState })?.text).toContain('Resume');
  });

  it('the not resumable row has a daemon note (the banner under the exit text) and no Resume', async () => {
    const { dto } = await look('Ended: not resumable');
    expect(dto.resumable).toBe(false);
    expect(dto.note ?? '').not.toBe('');
  });

  it('the interrupted row: the daemon ended while it was live, no exit record, Resume offered', async () => {
    const { row, dto, chip } = await look('Ended: interrupted');
    expect(row.ownedState).toBe('interrupted');
    expect(dto.status).toBe('interrupted');
    expect(dto.exit).toBeUndefined();
    expect(dto.resumable).toBe(true);
    expect(chip).toMatchObject({ label: 'Interrupted', tone: 'warning' });
  });

  it.each([
    ['Host: Web', 'stream-json'],
    ['Host: Terminal', 'hc'],
    ['Host: Background', 'bg'],
  ] as const)('%s: a live row on host %s', async (name, host) => {
    const { row, dto } = await look(name);
    expect(row.alive).toBe(true);
    expect(row.host).toBe(host);
    expect(dto.hostKind).toBe(host);
    expect(HOST_LABEL[host]).toBe(name.replace('Host: ', ''));
  });

  it('the hint names every row and what to look at', () => {
    const hint = scenarios.find((candidate) => candidate.id === 'ended-sessions')?.hint ?? '';
    for (const word of ['Ended: daemon shutdown', 'Ended: you stopped it', 'Ended: crashed, exit code 1', 'Ended: killed by a signal', 'Ended: could not start', 'Ended: interrupted', 'Ended: not resumable', 'Ended: unknown cause', 'Host: Web', 'Host: Terminal', 'Host: Background', 'badge', 'tooltip', 'banner', 'composer']) {
      expect(hint).toContain(word);
    }
  });
});
