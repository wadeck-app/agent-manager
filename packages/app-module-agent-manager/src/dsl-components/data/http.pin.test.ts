// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestJson, resetCsrfToken, seedCsrfToken } from './http.js';

type ShellCall = { url: string; params: unknown; body: unknown; headers: Record<string, string> | undefined };
let shellCalls: ShellCall[];
let plainCalls: string[];

/** The shell global the SDK reads (`__APP_CORE_SHELL__`): `fetcher` is the shell's own, `answer` decides what it does. */
function shell(answer: (call: ShellCall, index: number) => unknown): void {
  Reflect.set(globalThis, '__APP_CORE_SHELL__', {
    elevate: async () => undefined,
    fetcher: async (url: string, params?: unknown, body?: unknown, headers?: Record<string, string>) => {
      const call = { url, params, body, headers };
      shellCalls.push(call);
      return answer(call, shellCalls.length - 1);
    },
  });
}

const failure = (message: string, status?: number, code?: string): Error =>
  Object.assign(new Error(message), status === undefined ? {} : { status }, code === undefined ? {} : { code });

beforeEach(() => {
  shellCalls = [];
  plainCalls = [];
  seedCsrfToken('tok');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      plainCalls.push(url);
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as unknown as Response;
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(globalThis, '__APP_CORE_SHELL__');
  resetCsrfToken();
});

describe('sensitive routes go through the app-core shell fetcher (PIN)', () => {
  it('a sensitive route uses appFetcher with METHOD and the module path, the body and the CSRF header; no plain fetch', async () => {
    shell(() => ({ ok: true, sessionId: 's' }));
    const result = await requestJson('/owned/abc/permission-mode', { method: 'POST', body: { mode: 'plan' } });
    expect(result).toEqual({ ok: true, value: { ok: true, sessionId: 's' } });
    expect(shellCalls).toHaveLength(1);
    expect(shellCalls[0]).toMatchObject({ url: 'POST /api/modules/agent-manager/owned/abc/permission-mode', params: undefined, body: { mode: 'plan' } });
    // The shell adds the CSRF header (manifest csrf.route) and repeats a stale token itself: the module sends none.
    expect(Object.keys(shellCalls[0]?.headers ?? {}).map((name) => name.toLowerCase())).not.toContain('x-agent-manager-csrf');
    expect(plainCalls).toEqual([]);
  });

  it('does not pass a Content-Type of its own: the shell sets it, and two would be merged into one the server answers 415 to (seen live)', async () => {
    shell(() => ({ ok: true }));
    await requestJson('/guardrails/sessions/s/grants', { method: 'POST', body: { category: 'rm' } });
    const names = Object.keys(shellCalls[0]?.headers ?? {}).map((name) => name.toLowerCase());
    expect(names).not.toContain('content-type');
  });

  it.each([
    ['POST', '/owned/launch'],
    ['POST', '/owned/a/resume'],
    ['POST', '/owned/a/stop'],
    ['POST', '/owned/a/interrupt'],
    ['POST', '/owned/a/forget'],
    ['POST', '/owned/a/permissions/r1'],
    ['POST', '/sessions/a/reply'],
  ])('%s %s is sensitive', async (method, path) => {
    shell(() => ({ ok: true }));
    await requestJson(path, { method: method as 'POST' });
    expect(shellCalls).toHaveLength(1);
  });

  it('pin, seen, the transport preferences and every GET stay on the plain client', async () => {
    shell(() => {
      throw new Error('the shell must not be used');
    });
    await requestJson('/sessions/a/pin', { method: 'POST', body: { pinned: true } });
    await requestJson('/sessions/a/seen', { method: 'POST' });
    await requestJson('/sessions/a/reply/transport', { method: 'PUT', body: { transportId: 'socket' } });
    await requestJson('/reply/transport/default', { method: 'PUT', body: { transportId: null } });
    await requestJson('/owned');
    expect(plainCalls).toHaveLength(5);
    expect(shellCalls).toEqual([]);
  });

  it.each([
    ['pin-cancelled', 'Sensitive action cancelled: PIN not entered'],
    ['pin-unavailable', 'No PIN dialog is mounted in this page: reload it.'],
    ['pin-not-set', 'Choose a PIN first.'],
  ])('the shell failure with code %s shows the shell message as it is, and the action is not repeated', async (code, message) => {
    shell(() => {
      throw failure(message, code === 'pin-not-set' ? 403 : 401, code);
    });
    const result = await requestJson('/owned/a/stop', { method: 'POST' });
    expect(result).toEqual({ ok: false, text: message });
    expect(shellCalls).toHaveLength(1);
  });

  it('a shell with no PIN support (the SDK throws) shows its message as it is, with no fallback to a plain fetch', async () => {
    Reflect.deleteProperty(globalThis, '__APP_CORE_SHELL__');
    const result = await requestJson('/sessions/a/reply', { method: 'POST', body: { text: 'hi' } });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.text).toContain('the app-core shell does not provide');
    expect(plainCalls).toEqual([]);
  });

  it.each([
    ['an Error whose message is the text of an object', () => failure('[object Object]', 502)],
    ['a thrown plain object with no message', () => ({ code: 'x', error: { code: 'y' } })],
    ['a thrown object with a nested error', () => ({ error: { code: 'y' } })],
  ])('%s never reaches the user as "[object Object]"', async (_name, thrown) => {
    shell(() => {
      throw thrown();
    });
    const result = await requestJson('/sessions/a/reply', { method: 'POST', body: { text: 'hi' } });
    expect(result.ok).toBe(false);
    const text = result.ok === false ? result.text : '';
    expect(text).not.toContain('[object Object]');
    expect(text.length).toBeGreaterThan(20);
  });

  it('a thrown plain object with a message and a hint is read as "message. hint"', async () => {
    shell(() => {
      throw { message: 'The socket refused it.', hint: 'Send it again.' };
    });
    const result = await requestJson('/sessions/a/reply', { method: 'POST', body: { text: 'hi' } });
    expect(result).toEqual({ ok: false, text: 'The socket refused it. Send it again.' });
  });

  it('a 403 csrf-invalid of the shell is not repeated by the module (the shell repeats a stale token itself): one call, the message is shown', async () => {
    shell(() => {
      throw failure('The token is not one issued by this module run.', 403, 'csrf-invalid');
    });
    const result = await requestJson('/owned/a/stop', { method: 'POST' });
    expect(result).toEqual({ ok: false, text: 'The token is not one issued by this module run.' });
    expect(shellCalls).toHaveLength(1);
    expect(plainCalls).toEqual([]);
  });

  it('any other server refusal shows its message', async () => {
    shell(() => {
      throw failure('The body must be a JSON object. Send no body.', 400);
    });
    const result = await requestJson('/owned/a/resume', { method: 'POST' });
    expect(result).toEqual({ ok: false, text: 'The body must be a JSON object. Send no body.' });
  });
});

describe('a sensitive call that the caller gives up (AbortSignal)', () => {
  it('answers an empty failure at once and drops the late answer of the shell; the next call goes to the shell at once (the shell shares one PIN dialog)', async () => {
    const releases: ((value: unknown) => void)[] = [];
    shell(() => new Promise((resolve) => releases.push(resolve)));
    const first = new AbortController();
    const firstResult = requestJson('/guardrails/denials/commands?day=a', { signal: first.signal });
    await vi.waitFor(() => expect(shellCalls).toHaveLength(1));
    first.abort();
    expect(await firstResult).toEqual({ ok: false, text: '' });
    const second = requestJson('/guardrails/denials/commands?day=b');
    await vi.waitFor(() => expect(shellCalls).toHaveLength(2));
    releases[0]!({ ok: true, which: 'first' });
    releases[1]!({ ok: true, which: 'second' });
    expect(await second).toEqual({ ok: true, value: { ok: true, which: 'second' } });
  });

  it('a signal already aborted never calls the shell', async () => {
    shell(() => ({ ok: true }));
    const controller = new AbortController();
    controller.abort();
    expect(await requestJson('/guardrails/denials/commands', { signal: controller.signal })).toEqual({ ok: false, text: '' });
    expect(shellCalls).toEqual([]);
  });
});
