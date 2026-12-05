import { afterEach, describe, expect, it } from 'vitest';
import { NOT_SENSITIVE_ROUTES, SENSITIVE_ROUTES } from '../commons/routeClasses.js';
import { ID, useSandbox } from './apiFixtures.js';
import { createDaemonApi } from './daemon/daemonApi.js';
import { startFakeDaemon } from './daemon/fakeDaemon.js';
import type { FakeDaemon } from './daemon/fakeDaemon.js';
import { makeModule } from './testKit.js';

// The adoption of an EXTERNAL session (#71 slice A, threat-model T-26): GET /owned/:id/adopt-check and POST /owned/:id/adopt {force?}, a checked proxy of the daemon.

const box = useSandbox();
const START = 'agent-manager start --detach';
const EXTERNAL = ID(31);

let daemon: FakeDaemon | undefined;
afterEach(async () => {
  await daemon?.stop();
  daemon = undefined;
});

const mod = () => makeModule({ dataDir: box.data, options: { daemon: createDaemonApi({ cacheMs: 0, timeoutMs: 3000 }) } });

describe('GET /owned/:id/adopt-check', () => {
  it('answers where the process runs, from the daemon', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.external[EXTERNAL] = { state: 'hc', pid: 5001, terminal: 't7' };
    const { status, body } = await mod().call('GET', `/owned/${EXTERNAL}/adopt-check`);
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, check: { id: EXTERNAL, state: 'hc', pid: 5001, terminal: 't7' } });
    expect(daemon.requests.at(-1)).toMatchObject({ method: 'GET', path: `/sessions/${EXTERNAL}/adopt-check` });
  });

  it('a daemon that is down is data (HTTP 200, ok false) with the command to start it, never a blank page', async () => {
    daemon = await startFakeDaemon(box.config);
    await daemon.stopCleanly();
    daemon = undefined;
    const { status, body } = await mod().call('GET', `/owned/${EXTERNAL}/adopt-check`);
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: false, error: { code: 'daemon-not-running', hint: expect.stringContaining(START) } });
  });

  it('refuses a malformed id without calling the daemon', async () => {
    daemon = await startFakeDaemon(box.config);
    const before = daemon.requests.length;
    const answer = await mod().call('GET', '/owned/not-an-id/adopt-check');
    expect(answer.body.error.code).toBe('invalid-id');
    expect(daemon.requests.length).toBe(before);
  });

  it('is a plain read: no PIN class, no write effect', () => {
    const route = makeModule().registered.find((entry) => entry.key === 'GET /owned/:id/adopt-check');
    expect(route).toBeDefined();
    expect(route?.effect).toBeUndefined();
  });
});

describe('POST /owned/:id/adopt', () => {
  it('asks the daemon to adopt and answers the Web session, where it ran and the notes', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.external[EXTERNAL] = { state: 'hc', pid: 5001, terminal: 't7' };
    const { status, body } = await mod().call('POST', `/owned/${EXTERNAL}/adopt`, { body: {} });
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, from: 'hc', forced: false, readiness: { state: 'free', reasons: [] }, notes: ['fake adoption'], session: { id: EXTERNAL, hostKind: 'stream-json' } });
    expect(daemon.requests.at(-1)).toMatchObject({ method: 'POST', path: `/sessions/${EXTERNAL}/adopt`, body: { force: false } });
  });

  it('accepts no body at all and passes force only when the body says so', async () => {
    daemon = await startFakeDaemon(box.config);
    const none = await mod().call('POST', `/owned/${EXTERNAL}/adopt`);
    expect(none.status).toBe(200);
    expect(daemon.requests.at(-1)?.body).toEqual({ force: false });
    daemon.sessions = [];
    await mod().call('POST', `/owned/${EXTERNAL}/adopt`, { body: { force: true } });
    expect(daemon.requests.at(-1)?.body).toEqual({ force: true });
  });

  it('refuses a body that is not what the route takes (a folder, a model or a mode never come from the caller), without calling the daemon', async () => {
    daemon = await startFakeDaemon(box.config);
    const m = mod();
    const before = daemon.requests.length;
    for (const [body, code] of [
      [{ cwd: '/etc' }, 'unknown-field'],
      [{ model: 'haiku' }, 'unknown-field'],
      [{ force: 'yes' }, 'invalid-field'],
    ] as const) {
      const answer = await m.call('POST', `/owned/${EXTERNAL}/adopt`, { body });
      expect(answer.status, JSON.stringify(body)).toBe(400);
      expect(answer.body.error.code).toBe(code);
      expect(answer.body.error.hint.length).toBeGreaterThan(10);
    }
    expect((await m.call('POST', '/owned/not-an-id/adopt', { body: {} })).body.error.code).toBe('invalid-id');
    expect(daemon.requests.length).toBe(before);
  });

  it('keeps the refusal of the daemon with status, code and fix: a process in another terminal is exited by the user', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.external[EXTERNAL] = { state: 'other-terminal', pid: 5001 };
    const answer = await mod().call('POST', `/owned/${EXTERNAL}/adopt`, { body: {} });
    expect(answer.status).toBe(409);
    expect(answer.body.error).toMatchObject({ code: 'adopt-process-alive', message: expect.stringContaining('pid 5001'), hint: expect.stringContaining('Ctrl+C twice') });
  });

  it('a refusal switch-not-ready of the daemon reaches the page marked, so the page asks the user to confirm and sends force', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.fail.set(`POST /sessions/${EXTERNAL}/adopt`, { status: 409, code: 'switch-not-ready', reason: 'the session is not free to be adopted: Tool Bash `node wait.mjs` is running', fix: 'confirm these items and adopt again with force: true' });
    const answer = await mod().call('POST', `/owned/${EXTERNAL}/adopt`, { body: {} });
    expect(answer.status).toBe(409);
    expect(answer.body.message).toMatch(/^\[switch-not-ready\] the session is not free to be adopted/);
  });

  it('says the daemon is not running with the command to start it', async () => {
    daemon = await startFakeDaemon(box.config);
    await daemon.stopCleanly();
    daemon = undefined;
    const down = await mod().call('POST', `/owned/${EXTERNAL}/adopt`, { body: {} });
    expect(down.status).toBe(409);
    expect(down.body.error).toMatchObject({ code: 'daemon-not-running', hint: expect.stringContaining(START) });
  });

  it('a daemon that answers something else than an adoption result is a 502 that says it may have happened', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.adoptAnswer = { session: { id: EXTERNAL } };
    const answer = await mod().call('POST', `/owned/${EXTERNAL}/adopt`, { body: {} });
    expect(answer.status).toBe(502);
    // violations-suppress: ts/no-err-message-direct a field of a JSON response body, not a caught Error
    expect(answer.body.error.message).toMatch(/may have been done/);
  });

  it('is sensitive (PIN) and needs the CSRF header like every write route', async () => {
    expect(SENSITIVE_ROUTES).toContain('POST /owned/:id/adopt');
    expect(NOT_SENSITIVE_ROUTES).not.toContain('POST /owned/:id/adopt');
    expect(makeModule().registered.find((route) => route.key === 'POST /owned/:id/adopt')?.effect).toBe('sensitive');
    const answer = await makeModule().call('POST', `/owned/${EXTERNAL}/adopt`, { body: {}, headers: { 'sec-fetch-site': undefined } });
    expect(answer.status).toBe(403);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'csrf-required' } });
  });
});

describe('POST /owned/:id/adopt-kill (slice B)', () => {
  it('passes the typed confirmation and force to the daemon and answers the Web session, where it ran and the notes', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.external[EXTERNAL] = { state: 'other-terminal', pid: 5001 };
    const { status, body } = await mod().call('POST', `/owned/${EXTERNAL}/adopt-kill`, { body: { confirm: EXTERNAL.slice(0, 8), force: true } });
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, from: 'other-terminal', forced: true, notes: ['fake adoption by pid'], session: { id: EXTERNAL, hostKind: 'stream-json' } });
    expect(daemon.requests.at(-1)).toMatchObject({ method: 'POST', path: `/sessions/${EXTERNAL}/adopt-kill`, body: { confirm: EXTERNAL.slice(0, 8), force: true } });
  });

  it('refuses a body without the typed confirmation, or with another field, without calling the daemon', async () => {
    daemon = await startFakeDaemon(box.config);
    const m = mod();
    const before = daemon.requests.length;
    for (const [body, code] of [
      [{}, 'invalid-field'],
      [{ confirm: '' }, 'invalid-field'],
      [{ confirm: 5001 }, 'invalid-field'],
      [{ confirm: 'a', pid: 5001 }, 'unknown-field'],
      [{ confirm: 'a', force: 'yes' }, 'invalid-field'],
    ] as const) {
      const answer = await m.call('POST', `/owned/${EXTERNAL}/adopt-kill`, { body });
      expect(answer.status, JSON.stringify(body)).toBe(400);
      expect(answer.body.error.code).toBe(code);
      expect(answer.body.error.hint.length).toBeGreaterThan(10);
    }
    expect((await m.call('POST', '/owned/not-an-id/adopt-kill', { body: { confirm: 'a' } })).body.error.code).toBe('invalid-id');
    expect(daemon.requests.length).toBe(before);
  });

  it('keeps the refusal of the daemon (the identity proof failed) with its code, reason and fix', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.fail.set(`POST /sessions/${EXTERNAL}/adopt-kill`, { status: 409, code: 'adopt-kill-refused', reason: 'the process 5001 is not ended: the pid 5001 is now Docker Desktop, the pid was reused', fix: 'exit the session yourself in its terminal (Ctrl+C twice), then adopt; nothing was ended' });
    const answer = await mod().call('POST', `/owned/${EXTERNAL}/adopt-kill`, { body: { confirm: '5001' } });
    expect(answer.status).toBe(409);
    expect(answer.body.error).toMatchObject({ code: 'adopt-kill-refused', message: expect.stringContaining('Docker Desktop'), hint: expect.stringContaining('Ctrl+C twice') });
  });

  it('says the daemon is not running with the command to start it', async () => {
    daemon = await startFakeDaemon(box.config);
    await daemon.stopCleanly();
    daemon = undefined;
    const down = await mod().call('POST', `/owned/${EXTERNAL}/adopt-kill`, { body: { confirm: 'a' } });
    expect(down.status).toBe(409);
    expect(down.body.error).toMatchObject({ code: 'daemon-not-running', hint: expect.stringContaining(START) });
  });

  it('is sensitive (PIN) and needs the CSRF header like every write route', async () => {
    expect(SENSITIVE_ROUTES).toContain('POST /owned/:id/adopt-kill');
    expect(NOT_SENSITIVE_ROUTES).not.toContain('POST /owned/:id/adopt-kill');
    expect(makeModule().registered.find((route) => route.key === 'POST /owned/:id/adopt-kill')?.effect).toBe('sensitive');
    const answer = await makeModule().call('POST', `/owned/${EXTERNAL}/adopt-kill`, { body: { confirm: 'a' }, headers: { 'sec-fetch-site': undefined } });
    expect(answer.status).toBe(403);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'csrf-required' } });
  });
});
