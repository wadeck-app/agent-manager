import { describe, expect, it } from 'vitest';
import { ActionNotWiredError, runAction } from './http.js';

describe('runAction (a write sent by a page $actions handler)', () => {
  it('resolves the answer as an ok outcome', async () => {
    expect(await runAction(async () => ({ ok: true, id: 'x' }))).toEqual({ ok: true, value: { ok: true, id: 'x' } });
  });

  it('a rejection becomes the text of the Error (the machine code taken off and returned), and a network Error without status says the server cannot be reached', async () => {
    const refused = await runAction(() => Promise.reject(Object.assign(new Error('[switch-not-ready] The session is busy. Wait.'), { status: 409 })));
    expect(refused).toEqual({ ok: false, text: 'The session is busy. Wait.', code: 'switch-not-ready' });
    const network = await runAction(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(network).toMatchObject({ ok: false, text: expect.stringContaining('Cannot reach the app-core server') });
  });

  it('a page that did not wire the action says how, as it is (never "Cannot reach the app-core server")', async () => {
    const outcome = await runAction(() => Promise.reject(new ActionNotWiredError('This page does not run $actions.stopOwned: declare it under $actions.')));
    expect(outcome).toEqual({ ok: false, text: 'This page does not run $actions.stopOwned: declare it under $actions.' });
  });

  it('a handler that sent nothing (it resolved undefined) says the same action is still running', async () => {
    expect(await runAction(async () => undefined)).toMatchObject({ ok: false, text: expect.stringContaining('the same action is still running') });
  });
});
