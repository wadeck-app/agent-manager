import { getErrorMessage } from '../logic/errorText.js';
import { unmarkMessage } from '@/commons/errorMarks.js';
import { markModuleStale } from './staleModule.js';

/** Where the pages of this module live in the shell (a link to `/agents` alone is "Page not found": the shell serves a module under /modules/<id>/). */
export const PAGE_BASE = '/modules/agent-manager';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** A failure carries the machine code of the server's error when it sent one (the folder pickers tell a path outside the roots from a folder that does not exist). */
export type Outcome<T> = { ok: true; value: T } | { ok: false; text: string; code?: string };

/**
 * The one line to show for a failed answer: "message. hint". Understands the two error shapes of this module ({ message, hint } from the
 * session routes and { ok: false, error: { message, hint } } from the log and reply routes) and falls back to the HTTP status. Never throws.
 */
export function failureText(body: unknown, status: number): string {
  if (isRecord(body)) {
    const record = body;
    const nested = record['error'];
    const source = isRecord(nested) ? nested : record;
    const message = typeof source['message'] === 'string' ? source['message'] : typeof record['errorText'] === 'string' ? record['errorText'] : undefined;
    const hint = typeof source['hint'] === 'string' ? source['hint'] : undefined;
    if (message !== undefined) {
      return hint === undefined || message.includes(hint) ? message : `${message.replace(/\.$/, '')}. ${hint}`;
    }
  }
  return `The server answered HTTP ${status} without an explanation. Check that app-core is running and the module is registered.`;
}

/** A page action the page did not wire (see `useFeedActions`): its message says how to wire it and is shown as it is (it is not a network failure). */
export class ActionNotWiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ActionNotWiredError';
  }
}

/** What a failed fetch means to the user: the network, not the module. */
export function networkText(error: unknown): string {
  const detail = String(error);
  return `Cannot reach the app-core server (${detail}). Check that it is running, then retry.`;
}

/** What the fetcher threw as text: the message of an Error, the message (and hint) of a plain object; '' when nothing readable is there (never "[object Object]"). */
function thrownText(error: unknown): string {
  if (error instanceof Error) {
    const text = getErrorMessage(error);
    return text.includes('[object Object]') ? '' : text;
  }
  if (isRecord(error) && typeof error['message'] === 'string' && !error['message'].includes('[object Object]')) {
    const hint = typeof error['hint'] === 'string' ? error['hint'] : undefined;
    return hint === undefined || error['message'].includes(hint) ? error['message'] : `${error['message'].replace(/\.$/, '')}. ${hint}`;
  }
  return typeof error === 'string' && !error.includes('[object Object]') ? error : '';
}

/**
 * What the user reads when a call through the shell fetcher fails (it throws an Error with `status`, `code` and a message that is already the text to show).
 * The shell's message is shown as it is: the module interprets no outcome of the shell (PIN, elevation). Only an Error with no status is the network.
 */
export function shellFailureText(error: unknown): string {
  if (error instanceof ActionNotWiredError) {
    const { message: wiring } = error;
    return wiring;
  }
  const message = thrownText(error);
  const status = isRecord(error) || error instanceof Error ? Reflect.get(error, 'status') : undefined;
  if (message === '') {
    return `The server refused the request${typeof status === 'number' ? ` (HTTP ${status})` : ''} but its error could not be read (it was not a text). Check the app-core output for the reason, then retry.`;
  }
  return error instanceof TypeError ? networkText(error) : message;
}

/**
 * The text for the user when a page `$actions` handler (run by the shell fetcher) rejected: the same mapping as a failed `sensitiveCall` (`shellFailureText`),
 * with the machine code the route put in front of the text taken off. For a write or a read the page runs as a handler.
 */
export function actionFailureText(error: unknown): string {
  const { text, code } = unmarkMessage(shellFailureText(error));
  if (codeOf(error, code)?.startsWith('csrf-') === true) {
    markModuleStale();
    return STALE_MODULE_TEXT;
  }
  return text;
}

/** What the user reads when the module refused a write for its token (never the refusal of the module: it names a route and a header and is made for scripts). */
export const STALE_MODULE_TEXT = 'The page lost its link with agent-manager (it was restarted), so this action was not done. Reload the page, then try again.';

/** The machine code of a failed call: the one in front of the text (PIN-gated routes), else the `code` the shell fetcher put on the Error. */
function codeOf(error: unknown, marked: string | undefined): string | undefined {
  if (marked !== undefined) {
    return marked;
  }
  const code: unknown = isRecord(error) || error instanceof Error ? Reflect.get(error, 'code') : undefined;
  return typeof code === 'string' ? code : undefined;
}

type Attempt = { ok: true; value: unknown } | { ok: false; text: string; code?: string };

async function attempt(run: () => Promise<unknown>): Promise<Attempt> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    const { text, code: marked } = unmarkMessage(shellFailureText(error));
    const code = codeOf(error, marked);
    return { ok: false, text, ...(code === undefined ? {} : { code }) };
  }
}

/**
 * Runs a page `$actions` handler (`await actions.stopOwned({ id })`) and gives its answer as an `Outcome`, so a component keeps its own handling.
 * A rejection (the shell fetcher threw: a refusal of the route, the PIN dialog cancelled, the network) becomes `{ ok: false, text }` with the text of `actionFailureText`; a
 * handler that sent nothing (it resolved `undefined`: the same action was still running, the first call must end first) says so. The page also announces a failure as a notification.
 * A write refused for its CSRF token (the module restarted under the open page, the shell fetcher's own retry does not cover a call that went through the PIN dialog) is sent
 * ONCE more, silently: the fetcher then fetches a new token. When that fails too, the user reads `STALE_MODULE_TEXT` and the page shows a Reload button (`StaleModuleNotice`).
 */
export async function runAction<T>(run: () => Promise<unknown>): Promise<Outcome<T>> {
  let result = await attempt(run);
  if (!result.ok && result.code === 'csrf-invalid') {
    result = await attempt(run);
  }
  if (!result.ok) {
    if (result.code === 'csrf-invalid' || result.code === 'csrf-required') {
      markModuleStale();
      return { ok: false, text: STALE_MODULE_TEXT, code: result.code };
    }
    return { ok: false, text: result.text, ...(result.code === undefined ? {} : { code: result.code }) };
  }
  if (result.value === undefined) {
    return { ok: false, text: 'The request was not sent: the same action is still running (another call of it has not ended). Wait for it, then retry.' };
  }
  return { ok: true, value: result.value as T };
}
