import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplyTransport } from '@wadeck-app/agent-manager-core/reply';
import { useProcessInspector } from '../shared/processInspector.js';
import { type Harness, makeHarness } from '../testing/testHelpers.js';

// Nothing real is ever sent: the only transport is this fake, which records the calls.
const fakes = vi.hoisted(() => {
  const sent: { sessionId: string; text: string; id: string; origin: string }[] = [];
  const transport: ReplyTransport = {
    id: 'socket',
    kind: 'direct',
    deliveredAs: 'peer',
    describe: () => 'fake socket',
    probe: () => Promise.resolve({ available: true, reason: 'works', fix: '', details: {} }),
    send: (session, message) => {
      sent.push({ sessionId: session.sessionId, text: message.text, id: message.id, origin: message.origin });
      return Promise.resolve({ accepted: true, detail: 'fake' });
    },
  };
  return { sent, transport };
});
vi.mock('@wadeck-app/agent-manager-core/reply', async (importOriginal) => {
  const original = await importOriginal<typeof import('@wadeck-app/agent-manager-core/reply')>();
  return {
    ...original,
    get implementedTransports() {
      return [fakes.transport];
    },
  };
});

const SESSION = 'aaaaaaaa-1111-4222-8333-444444444444';
const MESSAGE = 'bbbbbbbb-1111-4222-8333-444444444444';

describe('the verbs another machine calls (sessions list, reply, remote manifest)', () => {
  let h: Harness;
  let sessionsDir: string;
  const run = (argv: string[], stdin?: string) => h.cli(argv, { env: { AGENT_MANAGER_SESSIONS_DIR: sessionsDir }, ...(stdin === undefined ? {} : { stdin }) });

  beforeEach(() => {
    h = makeHarness();
    useProcessInspector(null);
    fakes.sent.length = 0;
    sessionsDir = join(h.configDir, '..', 'sessions');
    mkdirSync(sessionsDir, { recursive: true });
    writeFileSync(join(sessionsDir, `${process.pid}.json`), JSON.stringify({ pid: process.pid, sessionId: SESSION, cwd: '/secret/work/shop', status: 'idle', name: 'shop-owner' }));
  });
  afterEach(() => {
    useProcessInspector(undefined);
    h.cleanup();
  });

  describe('sessions list', () => {
    it('--json prints the schema and the table fields only (no cwd, no pid)', async () => {
      const result = await run(['sessions', 'list', '--json']);
      expect(result.code).toBe(0);
      const doc = JSON.parse(result.out) as { schema: number; sessions: Record<string, unknown>[] };
      expect(doc.schema).toBe(1);
      expect(doc.sessions).toHaveLength(1);
      expect(doc.sessions[0]).toMatchObject({ sessionId: SESSION, name: 'shop-owner', folder: 'shop', alive: true });
      expect(result.out).not.toContain('secret');
      expect(result.out).not.toContain('"pid"');
    });

    it('a missing registry folder fails with the folder and what to do, never an empty list', async () => {
      const result = await h.cli(['sessions', 'list', '--json'], { env: { AGENT_MANAGER_SESSIONS_DIR: join(h.configDir, 'nope') } });
      expect(result.code).toBe(1);
      expect(result.err).toContain('nope');
    });

    it('is not available as a bare group word: a missing subcommand is a usage error', async () => {
      expect((await run(['sessions'])).code).toBe(2);
    });
  });

  describe('reply', () => {
    it('sends the stdin text through the reply service once per id and prints the delivery record', async () => {
      const first = await run(['reply', '--json', '--session', SESSION, '--id', MESSAGE, '--origin', 'remote-yoga6'], 'hello\nworld\n');
      expect(first.code).toBe(0);
      expect(JSON.parse(first.out)).toMatchObject({ id: MESSAGE, sessionId: SESSION, state: 'sent', transportId: 'socket', duplicate: false });
      expect(fakes.sent).toHaveLength(1);
      expect(fakes.sent[0]).toMatchObject({ id: MESSAGE, origin: 'remote-yoga6' });
      expect(fakes.sent[0]?.text).toContain('hello\nworld');
      // The retry of the same id (a new process: the dedupe comes from the audit file) sends nothing.
      const retry = await run(['reply', '--json', '--session', SESSION, '--id', MESSAGE, '--origin', 'remote-yoga6'], 'hello\nworld\n');
      expect(JSON.parse(retry.out)).toMatchObject({ id: MESSAGE, duplicate: true });
      expect(fakes.sent).toHaveLength(1);
    });

    it('the rate limit holds across processes (counted from the audit): the 7th message of a minute is refused with the wait', async () => {
      for (let n = 0; n < 6; n++) {
        const ok = await run(['reply', '--json', '--session', SESSION, '--id', `m${n}`], `message ${n}`);
        expect(ok.code).toBe(0);
      }
      const seventh = await run(['reply', '--json', '--session', SESSION, '--id', 'm6'], 'one more');
      expect(seventh.code).toBe(1);
      expect(seventh.err).toContain('limit 6');
      expect(seventh.err).toContain('same --id');
      expect(fakes.sent).toHaveLength(6);
      // A retry of a delivered one is still answered.
      expect(JSON.parse((await run(['reply', '--json', '--session', SESSION, '--id', 'm0'], 'message 0')).out)).toMatchObject({ duplicate: true });
    });

    it('fails loudly: no text, no session, unknown session, bad origin, no stdin at all', async () => {
      const empty = await run(['reply', '--session', SESSION], ' \n');
      expect(empty.code).toBe(1);
      expect(empty.err).toContain('empty');
      expect((await run(['reply'], 'x')).code).toBe(2);
      const unknown = await run(['reply', '--session', 'zzzzzzzz'], 'x');
      expect(unknown.code).toBe(1);
      expect(unknown.err).toContain('no session');
      expect((await run(['reply', '--session', SESSION, '--origin', 'a b'], 'x')).code).toBe(2);
      const none = await run(['reply', '--session', SESSION]);
      expect(none.code).toBe(1);
      expect(none.err).toContain('standard input');
      expect(fakes.sent).toHaveLength(0);
    });
  });

  describe('remote manifest', () => {
    it('prints the manifest as JSON with or without --json, and writes nothing', async () => {
      const before = readdirSync(h.configDir).sort();
      const plain = await run(['remote', 'manifest']);
      expect(plain.code).toBe(0);
      const manifest = JSON.parse(plain.out) as { v: number; entries: { id: string }[] };
      expect(manifest.entries.map((entry) => entry.id)).toEqual(['sessions-list', 'reply', 'version']);
      expect(JSON.parse((await run(['remote', 'manifest', '--json'])).out)).toEqual(manifest);
      expect(readdirSync(h.configDir).filter((name) => name !== 'logs').sort()).toEqual(before.filter((name) => name !== 'logs'));
    });
  });
});
