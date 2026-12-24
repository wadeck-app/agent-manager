import { afterEach, describe, expect, it } from 'vitest';
import { resetModuleStale } from './staleModule.js';
import { actionFailureText, runAction } from './http.js';

/** The refusal texts of the module (backend/csrf.ts: made for scripts, they name the route and the header). */
const REFUSAL = {
  'csrf-invalid': 'The X-Agent-Manager-Csrf token is not one issued by this module run (the module restarted, or the token is wrong). Fetch a new token with GET /csrf and retry once. The web UI sends it; a script must not call this route (T-08).',
  'csrf-required': 'This route changes state and needs the header X-Agent-Manager-Csrf (token of GET /csrf). The web UI sends it; a script must not call this route (T-08).',
};

/** What the shell fetcher throws for a refusal of the module (the text of the route kit, the code in front of it, the status). */
function refused(code: 'csrf-invalid' | 'csrf-required'): Error {
  return Object.assign(new Error(`[${code}] ${REFUSAL[code]}`), { status: 403 });
}

/** Words that name a route, a header or a threat-model id: a person never reads them. */
const SCRIPT_WORDS = /\b(GET|POST|PUT|DELETE)\s+\/|\/csrf\b|X-Agent-Manager|Sec-Fetch|\bT-\d{2}\b|\bscript\b|\btoken\b/i;

afterEach(resetModuleStale);

describe('runAction on a write refused for its CSRF token (the module restarted under the open page)', () => {
  it('asks again once, silently, and answers the second call', async () => {
    let calls = 0;
    const outcome = await runAction<{ ok: boolean }>(async () => {
      calls += 1;
      if (calls === 1) {
        throw refused('csrf-invalid');
      }
      return { ok: true };
    });
    expect(calls).toBe(2);
    expect(outcome).toEqual({ ok: true, value: { ok: true } });
  });

  it('also recognises the code the fetcher puts on the Error (a route that is not PIN-gated)', async () => {
    let calls = 0;
    const outcome = await runAction(async () => {
      calls += 1;
      if (calls === 1) {
        throw Object.assign(new Error('The token is not one issued by this module run'), { status: 403, code: 'csrf-invalid' });
      }
      return { ok: true };
    });
    expect(outcome.ok).toBe(true);
  });

  it('a second refusal says in plain words what happened, without a route, a header or a T-xx id, and keeps the code', async () => {
    let calls = 0;
    const outcome = await runAction(async () => {
      calls += 1;
      throw refused('csrf-invalid');
    });
    expect(calls).toBe(2);
    expect(outcome).toMatchObject({ ok: false, code: 'csrf-invalid' });
    if (outcome.ok) {
      throw new Error('expected a failure');
    }
    expect(outcome.text).toMatch(/reload/i);
    expect(outcome.text).not.toMatch(SCRIPT_WORDS);
  });

  it('a missing token (not a restart) is not retried and is said in the same plain words', async () => {
    let calls = 0;
    const outcome = await runAction(async () => {
      calls += 1;
      throw refused('csrf-required');
    });
    expect(calls).toBe(1);
    if (outcome.ok) {
      throw new Error('expected a failure');
    }
    expect(outcome.text).not.toMatch(SCRIPT_WORDS);
  });

  it('other refusals are not retried and keep their text', async () => {
    let calls = 0;
    const outcome = await runAction(async () => {
      calls += 1;
      throw Object.assign(new Error('The session is busy.'), { status: 409 });
    });
    expect(calls).toBe(1);
    expect(outcome).toEqual({ ok: false, text: 'The session is busy.' });
  });
});

describe('actionFailureText (a write that is shown without runAction)', () => {
  it('a refusal for the token reads in plain words too', () => {
    const text = actionFailureText(refused('csrf-invalid'));
    expect(text).toMatch(/reload/i);
    expect(text).not.toMatch(SCRIPT_WORDS);
  });
});
