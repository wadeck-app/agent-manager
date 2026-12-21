import { defaultConfigDir, getErrorMessage, type Session } from '@wadeck-app/agent-manager-core';
import { GRANT_MODES, MAX_CATEGORIES_PER_GRANT, MAX_RATIONALE_CHARS, type BatchGrantResult, type BatchGrantStatus, type GrantModeDto, type GrantsAddedDto, type RuleCategoryDto, type SessionRulesDto } from '../commons/guardrails.js';
import { CodedRequestError, fail, shaped } from './apiError.js';
import type { OwnedSource } from './daemon/ownedSource.js';
import { GuardrailsAdminError, grantBypass, listRules, type AdminRulesResult } from './guardrailsAdmin.js';
import { adminCallOf, errorText, folderOf, statusOf, withAuditProblem, writeAudit, type GrantsOptions } from './guardrailsGrantsRoutes.js';
import { ok, queryValue, type InlineFailure, type RouteAnswer, type RouteKit, type RouteRequest } from './routeKit.js';

/** GET /guardrails/sessions/:sessionId/rules as a view source (`inlineErrors=true`): a failure is `ok: false` with `code` and `errorText`, in the same shape. */
export type SessionRulesResponse = SessionRulesDto | InlineFailure;
import { findSession } from './sessionLookup.js';

/*
 * Add a bypass for ONE session, and the rules of the plugin for its folder. Threat-model T-23.
 *   POST /guardrails/sessions/:sessionId/grants   {categories, mode, rationale}: PIN-sensitive and CSRF, listed in commons/routeClasses.ts. One PIN, up to MAX_CATEGORIES_PER_GRANT
 *     categories, granted one after the other (the plugin's CLI takes one category per call); the answer holds one outcome per category.
 *   GET  /guardrails/sessions/:sessionId/rules    read-only, no PIN
 * The PIN gate of app-core ran before the handler; the handler still needs the user's access token (the Authorization header the shell fetcher sent) because the
 * plugin's CLI verifies it itself against app-core. The token goes to the CLI's stdin and nowhere else (guardrailsAdmin.ts); this file never logs, audits or answers it.
 * The folder is never sent by the caller: it is the session's current folder, as for the list and the revoke.
 */

/** The access token of the user: printable ASCII, no space, a sane length (a JWT is about 300 characters). */
const BEARER = /^Bearer ([\x21-\x7e]{1,4096})$/;
/** A category name of the plugin: lower-case words joined by hyphens. */
const CATEGORY = /^[a-z0-9][a-z0-9-]{0,63}$/;
/** After a grant the same request is refused for this long (a double click arrives after the first answer, too). */
const DUPLICATE_WINDOW_MS = 3000;

export function bearerOf(req: RouteRequest): string {
  const header = req.headers?.['authorization'];
  const value = typeof header === 'string' ? BEARER.exec(header)?.[1] : undefined;
  if (value === undefined) {
    throw new CodedRequestError(
      400,
      'pin-token-missing',
      'The request carries no PIN access token (an Authorization header of the form "Bearer <token>"), so nothing was granted',
      'Use the Agents page: it asks for the PIN and sends the token itself. A bypass is never granted without it.',
    );
  }
  return value;
}

/** True for a character that has no place in a one-line text: C0 and C1 controls, line and paragraph separators. */
function isControl(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;
}

/** ONE category, mode and rationale: what the core grants (one plugin call). */
export interface AddBody {
  category: string;
  mode: GrantModeDto;
  rationale: string;
}

/** What a request asks: several categories (1 to MAX_CATEGORIES_PER_GRANT, each once), one mode, one rationale. */
export interface GrantFields {
  categories: string[];
  mode: GrantModeDto;
  rationale: string;
}

/** The pair a plugin call grants. */
export const oneGrant = (fields: GrantFields, category: string): AddBody => ({ category, mode: fields.mode, rationale: fields.rationale });

/** The categories of a body: a non-empty list of distinct names, at most MAX_CATEGORIES_PER_GRANT. Nothing is deduplicated silently: a repeated name is refused. */
function parseCategories(value: unknown): string[] {
  const hint = 'Use names of GET /guardrails/sessions/:sessionId/rules, e.g. {"categories": ["rm", "kill"]}.';
  if (!Array.isArray(value) || value.length === 0) {
    throw new CodedRequestError(400, 'bad-request', `'categories' must be a list of at least one category name, got ${JSON.stringify(value)?.slice(0, 60)}`, hint);
  }
  const list = value as unknown[];
  if (list.length > MAX_CATEGORIES_PER_GRANT) {
    throw new CodedRequestError(400, 'bad-request', `'categories' has ${list.length} names, the limit is ${MAX_CATEGORIES_PER_GRANT} for one PIN`, `Ask for ${MAX_CATEGORIES_PER_GRANT} categories or fewer, then make a second request for the others.`);
  }
  const names = list.map((category) => {
    if (typeof category !== 'string' || !CATEGORY.test(category)) {
      throw new CodedRequestError(400, 'bad-request', `'categories' must hold category names (lower-case letters, digits and hyphens), got ${JSON.stringify(category)?.slice(0, 60)}`, hint);
    }
    return category;
  });
  const repeated = names.find((name, index) => names.indexOf(name) !== index);
  if (repeated !== undefined) {
    throw new CodedRequestError(400, 'bad-request', `The category '${repeated}' is listed twice`, 'List each category once: a bypass is never made twice by one request.');
  }
  return names;
}

/** The categories, mode and rationale of a body (the one of the single route and of the batch): the same checks, the same words. */
export function parseGrantFields(body: object): GrantFields {
  const categories = parseCategories(Reflect.get(body, 'categories'));
  const mode: unknown = Reflect.get(body, 'mode');
  const rationale: unknown = Reflect.get(body, 'rationale');
  if (typeof mode !== 'string' || !(GRANT_MODES as readonly string[]).includes(mode)) {
    throw new CodedRequestError(400, 'bad-request', `'mode' must be one of ${GRANT_MODES.join(', ')}, got ${JSON.stringify(mode)?.slice(0, 40)}`, 'once is one use, the others are time-boxed.');
  }
  if (typeof rationale !== 'string' || rationale.trim() === '') {
    throw new CodedRequestError(400, 'bad-request', "'rationale' must be a non-empty text: the plugin journal keeps it", 'Say in one line why this bypass is needed.');
  }
  if ([...rationale].length > MAX_RATIONALE_CHARS) {
    throw new CodedRequestError(400, 'bad-request', `'rationale' has ${[...rationale].length} characters, the limit is ${MAX_RATIONALE_CHARS}`, 'Shorten it to one line.');
  }
  if ([...rationale].some(isControl)) {
    throw new CodedRequestError(400, 'bad-request', "'rationale' must be plain text on one line: it has a line break or a control character", 'Remove the line breaks and control characters.');
  }
  return { categories, mode: mode as GrantModeDto, rationale: rationale.trim() };
}

function parseAddBody(body: unknown): GrantFields {
  const example = '{"categories": ["rm", "kill"], "mode": "once", "rationale": "why"}';
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new CodedRequestError(400, 'bad-request', 'The body must be a JSON object', `Send ${example} with Content-Type: application/json.`);
  }
  const extra = Object.keys(body).filter((key) => !['categories', 'mode', 'rationale'].includes(key));
  if (extra.length > 0) {
    throw new CodedRequestError(400, 'bad-request', `Unknown field(s) in the body: ${extra.map((key) => `'${key.slice(0, 40)}'`).join(', ')}`, `The fields are categories, mode and rationale, e.g. ${example}. The folder and the session come from the URL, never from the body.`);
  }
  return parseGrantFields(body);
}

interface Explained {
  status: number;
  code: string;
  message: string;
  hint: string;
}

/** The user-facing text of a refusal of the CLI. The plugin's own words are kept after "The plugin said:". */
function explain(failure: GuardrailsAdminError): Explained {
  const said = getErrorMessage(failure);
  const original = `The plugin said: ${said.slice(0, 400)}`;
  if (failure.code === 'plugin-error') {
    if (/elevation-required|older than 10 min|\blocked\b/i.test(said)) {
      return { status: 409, code: 'pin-expired', message: 'The PIN was entered more than 10 minutes ago: enter it again and retry', hint: `The PIN may also be locked after wrong attempts. Retry the action and type the PIN when asked. ${original}` };
    }
    if (/pin-not-set|no pin\b/i.test(said)) {
      return { status: 409, code: 'pin-not-set', message: 'No PIN is set in app-core, so the plugin cannot check who asks', hint: `Run 'app-core-cli pin set' once in a terminal, then retry. ${original}` };
    }
    if (/unreachable|stale port|ECONNREFUSED|timed out|timeout/i.test(said)) {
      return { status: 502, code: 'app-core-unreachable', message: 'The plugin could not reach app-core to check the PIN', hint: `Check that app-core is running (restart it if its port file is stale), then retry. ${original}` };
    }
    if (/not bypassable|cannot be bypassed|not-bypassable/i.test(said)) {
      return { status: 409, code: 'not-bypassable', message: 'The plugin says this category cannot be bypassed', hint: `No bypass can lift it. ${original}` };
    }
    if (/spam/i.test(said)) {
      return { status: 409, code: 'spam-lock', message: 'The plugin refuses new bypasses for this session for a moment: too many requests', hint: `Wait a minute and retry. ${original}` };
    }
    return { status: 502, code: 'plugin-error', message: said, hint: 'Fix what the message says, then retry.' };
  }
  return { status: statusOf(failure.code), code: failure.code, message: said, hint: failure.hint === '' ? 'Refresh the list and retry.' : failure.hint };
}

/** Why a category cannot be granted, in words: the plugin owns the reason, the module reports what the rules say. */
function notBypassableText(rule: RuleCategoryDto): string {
  const why = rule.hardcoded || rule.source === 'hardcoded' ? 'it is hardcoded in the plugin' : `the plugin marks it as not bypassable (source: ${rule.source}, decision: ${rule.decision})`;
  return `'${rule.name}' cannot be bypassed: ${why}`;
}

/** Why one grant was not made: the HTTP status the single route answers with, and the machine code, message and fix of every route. */
export interface GrantRefusal {
  ok: false;
  status: number;
  code: string;
  message: string;
  hint: string;
}

/** One grant the plugin made. */
export interface GrantAddedDto {
  ok: true;
  id: string;
  category: string;
  mode: GrantModeDto;
  sessionId: string;
  cwd: string;
  /** Epoch ms. */
  expiresAt: number;
  origin: string | null;
  /** '' when the audit line was written; else why it was not (the grant IS made). */
  auditError: string;
}

export type GrantOutcome = { ok: true; added: GrantAddedDto } | GrantRefusal;

/** The grant of ONE session, shared by POST /guardrails/sessions/:sessionId/grants and the batch route. It holds the double-submit protection. */
export interface GrantCore {
  /**
   * The whole logic of one grant: the folder of the session, the duplicate guard, the rules of THAT folder (the category must be bypassable there), the plugin's CLI with
   * the token on its stdin, one audit line. Never throws for a refusal or a failure of the plugin (they are the outcome). `auditExtra` adds plain fields to the audit line.
   */
  grantOne: (session: Session, body: AddBody, token: string, auditExtra?: Record<string, unknown>) => Promise<GrantOutcome>;
  /** The audit line of a session the batch did not attempt (its outcome starts with "not-attempted"). Returns why it could not be written, '' when written. */
  auditSkipped: (session: Session, body: AddBody, outcome: string, auditExtra?: Record<string, unknown>) => Promise<string>;
}

const refusal = (status: number, code: string, message: string, hint: string): GrantRefusal => ({ ok: false, status, code, message, hint });

export function createGrantCore(options: GrantsOptions): GrantCore {
  const configDirOf = (): string => options.configDir ?? defaultConfigDir(process.env);
  // Double-submit protection: a request for the same session and category while one runs (or just succeeded) is refused. A failure frees the key at once.
  const running = new Set<string>();
  const granted = new Map<string, number>();

  async function grantOne(session: Session, body: AddBody, token: string, auditExtra: Record<string, unknown> = {}): Promise<GrantOutcome> {
    const folder = await folderOf(session);
    if (folder.cwd === '') {
      return refusal(409, 'no-cwd', `The folder of session ${session.sessionId} is unknown, so nothing was granted`, 'Send a message in the session so that Claude Code reports its folder, then retry.');
    }
    const key = `${session.sessionId}|${body.category}`;
    const recent = granted.get(key);
    if (running.has(key) || (recent !== undefined && Date.now() - recent < DUPLICATE_WINDOW_MS)) {
      return refusal(409, 'duplicate-request', `A ${body.category} bypass for this session is already being made or was made a moment ago`, 'Refresh the list of bypasses: the first request is the one that counts.');
    }
    running.add(key);
    let made = false;
    const audit = async (id: string, outcome: string): Promise<string> =>
      writeAudit(configDirOf(), { ...auditExtra, time: Date.now(), kind: 'bypass-grant', sessionId: session.sessionId, id, category: body.category, cwd: folder.cwd, outcome, mode: body.mode, rationale: body.rationale }, 'The bypass state is as the plugin left it');
    try {
      const rules: AdminRulesResult = await listRules({ ...adminCallOf(options), cwd: folder.cwd });
      const rule = rules.categories.find((candidate) => candidate.name === body.category);
      if (rule === undefined) {
        const message = `The plugin has no category '${body.category}' for ${folder.cwd}`;
        const problem = await audit('', `refused: unknown-category: ${message}`);
        const names = rules.categories.filter((candidate) => candidate.bypassable).map((candidate) => candidate.name);
        return refusal(400, 'unknown-category', message, withAuditProblem(`Bypassable categories: ${names.slice(0, 20).join(', ')}${names.length > 20 ? `, and ${names.length - 20} more` : ''}.`, problem));
      }
      if (!rule.bypassable) {
        const message = notBypassableText(rule);
        const problem = await audit('', `refused: not-bypassable: ${message}`);
        return refusal(409, 'not-bypassable', message, withAuditProblem('No bypass can lift it; only a person can change it in the plugin configuration.', problem));
      }
      const result = await grantBypass({ ...adminCallOf(options), cwd: folder.cwd, sessionId: session.sessionId, category: body.category, mode: body.mode, rationale: body.rationale, token });
      granted.set(key, Date.now());
      made = true;
      const auditError = await audit(result.id, 'granted');
      return { ok: true, added: { ok: true, id: result.id, category: result.category, mode: body.mode, sessionId: session.sessionId, cwd: folder.cwd, expiresAt: Date.parse(result.expires), origin: result.origin, auditError } };
    } catch (error) {
      if (error instanceof GuardrailsAdminError) {
        const explained = explain(error);
        // Not installed: nothing ran, so there is nothing to audit. The audit line holds the code and the (token-free) message, cut.
        const problem = error.code === 'not-installed' ? '' : await audit('', `failed: ${explained.code}: ${getErrorMessage(error)}`.slice(0, 500));
        return refusal(explained.status, explained.code, explained.message, withAuditProblem(explained.hint, problem));
      }
      throw error;
    } finally {
      running.delete(key);
      if (!made) {
        granted.delete(key);
      }
    }
  }

  async function auditSkipped(session: Session, body: AddBody, outcome: string, auditExtra: Record<string, unknown> = {}): Promise<string> {
    const folder = await folderOf(session);
    return writeAudit(configDirOf(), { ...auditExtra, time: Date.now(), kind: 'bypass-grant', sessionId: session.sessionId, id: '', category: body.category, cwd: folder.cwd, outcome, mode: body.mode, rationale: body.rationale }, 'Nothing was granted');
  }

  return { grantOne, auditSkipped };
}

/** The codes after which the next grants with the same token would fail the same way: nothing more is launched. */
export const TOKEN_CODES = ['pin-expired', 'pin-not-set'];

/** The failure words of a refusal: the message, then the fix. */
export const refusalText = (failure: Pick<GrantRefusal, 'message' | 'hint'>): string => `${failure.message.replace(/\.$/, '')}. ${failure.hint}`;

/** What a session answers when a token code stopped the work: nothing was asked of the plugin for these pairs. */
export const notAttemptedText = (code: string): string =>
  code === 'pin-not-set'
    ? 'Not attempted: no PIN is set in app-core. Run app-core-cli pin set once in a terminal, then retry the remaining bypasses.'
    : 'Not attempted: the PIN access token expired while the request ran (it lives 10 minutes). Enter the PIN again and retry the remaining bypasses.';

/**
 * The categories of ONE session, one after the other (the plugin's CLI takes one category and its spam lock is per session, so no two calls overlap for a session).
 * Never throws for a refusal or a failure: each category is an outcome of its own. When a call fails on the PIN token (`stop` is told), the categories after it, and every
 * pair another session starts afterwards (`stopped()`), are `not-attempted` with their own audit line.
 */
export async function grantCategories(
  core: GrantCore,
  session: Session,
  name: string,
  fields: GrantFields,
  token: string,
  auditExtra: Record<string, unknown>,
  stopped: () => string | undefined,
  stop: (code: string) => void,
): Promise<BatchGrantResult[]> {
  const results: BatchGrantResult[] = [];
  for (const category of fields.categories) {
    const body = oneGrant(fields, category);
    const base = { sessionId: session.sessionId, name, category };
    const earlier = stopped();
    if (earlier !== undefined) {
      const text = notAttemptedText(earlier);
      const problem = await core.auditSkipped(session, body, `not-attempted: ${earlier}`, auditExtra);
      results.push({ ...base, status: 'not-attempted', code: earlier, text: problem === '' ? text : `${text} ${problem}` });
      continue;
    }
    try {
      const outcome = await core.grantOne(session, body, token, auditExtra);
      if (outcome.ok) {
        const { added } = outcome;
        results.push({ ...base, status: 'granted', code: '', text: `Granted ${added.category} (${added.mode})${added.auditError === '' ? '' : `. ${added.auditError}`}`, id: added.id, cwd: added.cwd });
        continue;
      }
      if (TOKEN_CODES.includes(outcome.code)) {
        stop(outcome.code);
      }
      const status: BatchGrantStatus = outcome.status < 500 && !TOKEN_CODES.includes(outcome.code) ? 'refused' : 'failed';
      results.push({ ...base, status, code: outcome.code, text: refusalText(outcome) });
    } catch (error) {
      results.push({ ...base, status: 'failed', code: 'unexpected', text: `Unexpected failure: ${getErrorMessage(error)}. Look at the app-core output and report it.` });
    }
  }
  return results;
}

export const countOf = (results: readonly BatchGrantResult[]): Record<BatchGrantStatus, number> => {
  const counts: Record<BatchGrantStatus, number> = { granted: 0, refused: 0, failed: 0, 'not-attempted': 0 };
  for (const result of results) {
    counts[result.status] += 1;
  }
  return counts;
};

export function registerAddRoutes(kit: RouteKit, options: GrantsOptions, owned: OwnedSource, core: GrantCore = createGrantCore(options)): void {

  kit.route('GET', '/guardrails/sessions/:sessionId/rules', async (req) => {
    queryValue(req.query, 'inlineErrors');
    const found = await findSession(req.params?.['sessionId'], owned);
    const empty = (sessionId: string, cwd: string, cwdNote: string, code: string, text: string): RouteAnswer => ok({ ok: false, code, sessionId, cwd, cwdNote, configPath: '', configPresent: false, configError: '', categories: [], errorText: text } satisfies SessionRulesDto);
    if ('registryError' in found) {
      return empty(req.params?.['sessionId'] ?? '', '', '', 'registry-unreadable', `The session registry cannot be read: ${found.registryError.message}. ${found.registryError.hint}`);
    }
    const { session } = found;
    const folder = await folderOf(session);
    if (folder.cwd === '') {
      return empty(session.sessionId, '', '', 'no-cwd', 'The folder of this session is unknown (neither the registry nor the transcript give one), so the plugin cannot be asked. Send a message in the session so that Claude Code reports it, then refresh.');
    }
    try {
      const rules = await listRules({ ...adminCallOf(options), cwd: folder.cwd });
      return ok({
        ok: true,
        code: '',
        sessionId: session.sessionId,
        cwd: folder.cwd,
        cwdNote: folder.note,
        configPath: rules.config.path ?? '',
        configPresent: rules.config.present,
        configError: rules.config.error ?? '',
        categories: rules.categories,
        errorText: '',
      } satisfies SessionRulesDto);
    } catch (error) {
      if (error instanceof GuardrailsAdminError) {
        return empty(session.sessionId, folder.cwd, folder.note, error.code, errorText(error));
      }
      throw error;
    }
  });

  kit.route(
    'POST',
    '/guardrails/sessions/:sessionId/grants',
    shaped(async (req) => {
      // The token first: without it nothing else is looked at, and it is the only place it is read from.
      const token = bearerOf(req);
      const body = parseAddBody(req.body);
      const found = await findSession(req.params?.['sessionId'], owned);
      if ('registryError' in found) {
        return fail(409, 'registry-unreadable', `The session registry cannot be read: ${found.registryError.message}`, found.registryError.hint);
      }
      const { session } = found;
      let tokenFailure: string | undefined;
      const results = await grantCategories(
        core,
        session,
        session.name ?? session.folder,
        body,
        token,
        {},
        () => tokenFailure,
        (code) => {
          tokenFailure ??= code;
        },
      );
      return ok({ ok: true, sessionId: session.sessionId, mode: body.mode, results, counts: countOf(results) } satisfies GrantsAddedDto);
    }),
    { sensitive: true },
  );
}
