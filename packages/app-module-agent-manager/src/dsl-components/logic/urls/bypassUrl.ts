import type { UrlParamService } from '@wadeck-app/dsl-ui';
import { GRANT_MODES, type GrantModeDto } from '#dsl-components/shared.js';

/**
 * The address of the batch Add bypass dialog (an overlay the user opens has URL state): `bypass` opens it and holds the sessions, `bcat` the chosen categories
 * (comma separated), `bdur` the duration. The reason is NEVER in the address (free text that may be private).
 *
 * How the sessions are encoded: the selection is not stored anywhere, so the address carries it. A session id is a 36 character uuid and a batch has up to 20, so each id is
 * written as the SHORTEST prefix (at least 8 characters) that no other session of the page shares, joined by `.` (about 180 characters for 20 sessions). Reading
 * resolves each prefix against the sessions the page has now; a prefix that matches no session (it ended and was forgotten) or several is SAID in `problems` and left out,
 * never replaced in silence.
 */
export const BYPASS_PARAM = { open: 'bypass', categories: 'bcat', duration: 'bdur' } as const;

const MIN_PREFIX = 8;
const SEPARATOR = '.';
const FIELD_PARAMS = [BYPASS_PARAM.categories, BYPASS_PARAM.duration];

interface HasId {
  sessionId: string;
}

export interface BypassUrl<T extends HasId> {
  open: boolean;
  /** The sessions the address names that the page has, in the order of the address. */
  rows: T[];
  /** The categories the address chose (undefined: none written, the dialog decides). */
  categories: string[] | undefined;
  mode: GrantModeDto;
  /** What the address holds that cannot be used, one sentence each; empty when everything resolved. */
  problems: string[];
}

const same = (left: string, right: string): boolean => left.toLowerCase() === right.toLowerCase();

/** The shortest prefix of `id` (at least 8 characters) that no other id of `all` starts with. */
function shortId(id: string, all: readonly HasId[]): string {
  const lower = id.toLowerCase();
  const others = all.map((item) => item.sessionId.toLowerCase()).filter((other) => other !== lower);
  for (let length = Math.min(MIN_PREFIX, lower.length); length < lower.length; length += 1) {
    const prefix = lower.slice(0, length);
    if (!others.some((other) => other.startsWith(prefix))) {
      return prefix;
    }
  }
  return lower;
}

/** The dialog state the address describes, resolved against `rows` (every session of the page). Call it only once the page has its sessions. */
export function readBypassUrl<T extends HasId>(get: (key: string) => string | null, rows: readonly T[]): BypassUrl<T> {
  const raw = get(BYPASS_PARAM.open);
  const problems: string[] = [];
  const found: T[] = [];
  const missing: string[] = [];
  for (const token of (raw ?? '').split(SEPARATOR).filter((part) => part !== '')) {
    const lower = token.toLowerCase();
    const matches = rows.filter((row) => row.sessionId.toLowerCase().startsWith(lower));
    if (matches.length > 1) {
      problems.push(`${token} matches ${matches.length} sessions: it is left out. Select the sessions again.`);
    } else if (matches[0] === undefined) {
      missing.push(token);
    } else if (!found.some((row) => same(row.sessionId, matches[0]?.sessionId ?? ''))) {
      found.push(matches[0]);
    }
  }
  if (missing.length > 0) {
    problems.unshift(`${missing.length === 1 ? '1 session' : `${missing.length} sessions`} of the link ${missing.length === 1 ? 'does' : 'do'} not exist any more (${missing.join(', ')}): ${missing.length === 1 ? 'it is' : 'they are'} left out.`);
  }
  const duration = get(BYPASS_PARAM.duration);
  let mode: GrantModeDto = 'once';
  if (duration !== null) {
    if ((GRANT_MODES as readonly string[]).includes(duration)) {
      mode = duration as GrantModeDto;
    } else {
      problems.push(`The address holds ${BYPASS_PARAM.duration}=${duration}, which is not a duration (${GRANT_MODES.join(', ')}): once is used.`);
    }
  }
  const cat = get(BYPASS_PARAM.categories);
  const categories = cat === null || cat === '' ? undefined : cat.split(',').filter((name) => name !== '');
  return { open: raw !== null && raw !== '', rows: found, categories, mode, problems };
}

/** Opens the dialog for `selected`: ONE new history entry (Back closes it). `all` is every session of the page, for the unique prefixes. */
export function openBypassUrl(service: UrlParamService, selected: readonly HasId[], all: readonly HasId[]): void {
  service.set(BYPASS_PARAM.open, selected.map((row) => shortId(row.sessionId, all)).join(SEPARATOR), { replace: false, remove: FIELD_PARAMS });
}

export interface BypassChoice {
  /** The categories the user chose (undefined: none yet, or the single one on offer, which the dialog derives again). */
  categories: string[] | undefined;
  mode: GrantModeDto;
}

/** Writes the choices into the address: only what differs, replacing the current entry (a click is not a page). */
export function syncBypassUrl(service: UrlParamService, choice: BypassChoice): void {
  const wanted = choice.categories === undefined || choice.categories.length === 0 ? null : choice.categories.join(',');
  if (service.get(BYPASS_PARAM.categories) !== wanted) {
    service.set(BYPASS_PARAM.categories, wanted, { replace: true });
  }
  if (service.get(BYPASS_PARAM.duration) !== choice.mode) {
    service.set(BYPASS_PARAM.duration, choice.mode, { replace: true });
  }
}

/** Closes the dialog: the parameter and its choices are removed (the current entry is replaced, so Back goes to the page before it opened). */
export function closeBypassUrl(service: UrlParamService): void {
  service.set(BYPASS_PARAM.open, null, { replace: true, remove: FIELD_PARAMS });
}
