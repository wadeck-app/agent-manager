import { MAX_BATCH_GRANT_PAIRS, MAX_BATCH_GRANT_SESSIONS, MAX_BATCH_REVOKE_ITEMS, MAX_CATEGORIES_PER_GRANT, type BatchGrantResult, type BatchGrantStatus, type BatchRevokeResult, type BatchRevokeStatus, type CliGrantDto, type GrantModeDto, type RuleCategoryDto } from '#dsl-components/shared.js';
import { addableCategories, categoriesText, modeWords, reasonKey, reasonWords } from '#dsl-components/logic/forms/grantForm.js';

/*
 * The rules of the batch Add bypass and Remove bypass dialogs (threat-model T-24): which categories to offer, what the button says, how the results read. Pure.
 */

export { MAX_BATCH_GRANT_PAIRS, MAX_BATCH_GRANT_SESSIONS, MAX_BATCH_REVOKE_ITEMS };

/** The categories that a bypass can lift in EVERY list (one list per distinct folder), in the order and with the decision of the first list. */
export function commonCategories(lists: readonly (readonly RuleCategoryDto[])[]): RuleCategoryDto[] {
  const [first, ...others] = lists;
  if (first === undefined) {
    return [];
  }
  const everywhere = others.map((list) => new Set(addableCategories(list).map((rule) => rule.name)));
  return addableCategories(first).filter((rule) => everywhere.every((names) => names.has(rule.name)));
}

/** The categories that a bypass can lift in at least one folder but not in every one: what `commonCategories` leaves out, in the order first met. */
export function notSharedCategories(lists: readonly (readonly RuleCategoryDto[])[]): string[] {
  const common = new Set(commonCategories(lists).map((rule) => rule.name));
  const left = new Set<string>();
  for (const list of lists) {
    for (const rule of addableCategories(list)) {
      if (!common.has(rule.name)) {
        left.add(rule.name);
      }
    }
  }
  return [...left];
}

export const sessionsOf = (count: number): string => (count === 1 ? '1 session' : `${count} sessions`);
export const bypassesOf = (count: number): string => (count === 1 ? '1 bypass' : `${count} bypasses`);

/** "Allow rm, kill once in 3 sessions", "Allow git-push for 30 min in 1 session". */
export function grantConfirmLine(categories: readonly string[], mode: GrantModeDto, count: number): string {
  return `Allow ${categoriesText(categories)} ${mode === 'once' ? '' : 'for '}${modeWords(mode)} in ${sessionsOf(count)}`;
}

export interface GrantBlockInput {
  count: number;
  /** The categories chosen (none yet: the button asks to choose). */
  categories: readonly string[];
  /** What `rationaleProblem` says of the reason: '' when it is fine. */
  reasonProblem: string;
  /** The rules are still being read. */
  loading: boolean;
  /** How many categories can be chosen (default 0): with some and none chosen, the sentence asks to choose instead of saying none exists. */
  choices?: number;
}

/** Why the Add bypass button is off, in words; empty when the batch can be sent. */
export function grantBlockText({ count, categories, reasonProblem, loading, choices = 0 }: GrantBlockInput): string {
  if (count === 0) {
    return 'Select at least one session.';
  }
  if (count > MAX_BATCH_GRANT_SESSIONS) {
    return `A batch has at most ${MAX_BATCH_GRANT_SESSIONS} sessions: untick ${count - MAX_BATCH_GRANT_SESSIONS}, then do the rest in a second batch.`;
  }
  if (loading) {
    return 'Reading the categories from the plugin...';
  }
  if (categories.length === 0 && choices > 0) {
    return 'Choose at least one category to bypass.';
  }
  if (categories.length === 0) {
    return 'No category can be bypassed in every selected folder: select fewer sessions, or sessions of folders with the same rules.';
  }
  if (categories.length > MAX_CATEGORIES_PER_GRANT) {
    return `At most ${MAX_CATEGORIES_PER_GRANT} categories per request: remove ${categories.length - MAX_CATEGORIES_PER_GRANT}.`;
  }
  if (count * categories.length > MAX_BATCH_GRANT_PAIRS) {
    return `A batch grants at most ${MAX_BATCH_GRANT_PAIRS} bypasses (sessions x categories), now ${count} x ${categories.length} = ${count * categories.length}: untick sessions or remove categories.`;
  }
  return reasonProblem;
}

const STATUS_ORDER: BatchGrantStatus[] = ['granted', 'refused', 'failed', 'not-attempted'];

/**
 * What the counts count, said once: bypasses, that is one per (session, category). "6 bypasses granted, 3 refused, 1 not attempted"; the unit is on the first part only,
 * and the list below says which sessions.
 */
export function grantSummaryText(results: readonly BatchGrantResult[]): string {
  return STATUS_ORDER.flatMap((status) => {
    const count = results.filter((result) => result.status === status).length;
    return count === 0 ? [] : [{ count, words: status.replace('-', ' ') }];
  })
    .map(({ count, words }, index) => (index === 0 ? `${bypassesOf(count)} ${words}` : `${count} ${words}`))
    .join(', ');
}

/** The codes of the PIN token: a session that failed on them was granted nothing and may be retried once the PIN is entered again. */
const TOKEN_CODES = ['pin-expired', 'pin-not-set'];

/** The pairs a second batch may retry: the not-attempted ones, and those that failed because the PIN token expired. Never a refusal, never a granted pair. */
export function retryableGrants(results: readonly BatchGrantResult[]): BatchGrantResult[] {
  return results.filter((result) => result.status === 'not-attempted' || (result.status === 'failed' && TOKEN_CODES.includes(result.code)));
}

/**
 * The retry as requests: one per category (its sessions). A request is the product of its categories and its sessions, so one request for several categories could
 * grant again a pair that already went through; one category per request never does.
 */
export function retryGroups(results: readonly BatchGrantResult[]): { category: string; sessionIds: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const result of retryableGrants(results)) {
    groups.set(result.category, [...(groups.get(result.category) ?? []), result.sessionId]);
  }
  return [...groups.entries()].map(([category, sessionIds]) => ({ category, sessionIds }));
}

const pairKey = (result: Pick<BatchGrantResult, 'sessionId' | 'category'>): string => `${result.sessionId.toLowerCase()}|${result.category}`;

/** The results of a retry replace the earlier ones of the same pair; the other pairs stay as they were. */
export function mergeGrantResults(previous: readonly BatchGrantResult[], answered: readonly BatchGrantResult[]): BatchGrantResult[] {
  return previous.map((old) => answered.find((fresh) => pairKey(fresh) === pairKey(old)) ?? old);
}

/** The granted pairs by session, in the order of the results: "shop-a: rm, kill". */
export function grantedBySession(results: readonly BatchGrantResult[]): { sessionId: string; name: string; categories: string[] }[] {
  const sessions = new Map<string, { sessionId: string; name: string; categories: string[] }>();
  for (const result of results.filter((item) => item.status === 'granted')) {
    const known = sessions.get(result.sessionId) ?? { sessionId: result.sessionId, name: result.name, categories: [] };
    known.categories.push(result.category);
    sessions.set(result.sessionId, known);
  }
  return [...sessions.values()];
}

const PROBLEM_ORDER: BatchGrantStatus[] = ['failed', 'refused', 'not-attempted'];
const PROBLEM_WORDS: Record<Exclude<BatchGrantStatus, 'granted'>, string> = { failed: 'Failed', refused: 'Refused', 'not-attempted': 'Not attempted' };

/** What went wrong (failed, refused, not attempted: in that order, each group in the order of the list) apart from the sessions that were granted. */
export function splitGrantResults(results: readonly BatchGrantResult[]): { problems: BatchGrantResult[]; granted: BatchGrantResult[] } {
  return {
    problems: PROBLEM_ORDER.flatMap((status) => results.filter((result) => result.status === status)),
    granted: results.filter((result) => result.status === 'granted'),
  };
}

/** One status and its reason, said once: "Refused: 'rm' cannot be bypassed"; the server's text that already starts with the status is kept as it is. */
export function grantProblemText(result: BatchGrantResult): string {
  if (result.status === 'granted') {
    return result.text;
  }
  const words = PROBLEM_WORDS[result.status];
  if (result.text === '') {
    return words;
  }
  return result.text.toLowerCase().startsWith(words.toLowerCase()) ? result.text : `${words}: ${result.text}`;
}

/** One line of the problems: the sessions and the categories that met the same outcome for the same reason, the reason said once. */
export interface GrantProblemLine {
  status: Exclude<BatchGrantStatus, 'granted'>;
  names: string[];
  sessionIds: string[];
  categories: string[];
  /** The status then the reason ("Refused: ..."), as `grantProblemText` writes it, with the category name taken out when several categories share it. */
  text: string;
}

/**
 * The problems as lines for DISPLAY only (the retry works on the pairs). Step 1: per session, the categories with the same status, code and reason (the category name
 * taken out of the sentence, `reasonKey`). Step 2: sessions with the same outcome, reason AND categories share a line ("g1, g2 (kill, rm): ..."), so a folder rule that
 * refuses five sessions reads once; sessions that differ in categories stay apart, a merged line could not say who got what. Failures first, then refusals, then not attempted.
 */
export function groupGrantProblems(results: readonly BatchGrantResult[]): GrantProblemLine[] {
  interface PerSession { status: GrantProblemLine['status']; code: string; key: string; first: string; sessionId: string; name: string; categories: string[] }
  const perSession = new Map<string, PerSession>();
  for (const result of splitGrantResults(results).problems) {
    const key = reasonKey(grantProblemText(result), result.category);
    const id = [result.sessionId.toLowerCase(), result.status, result.code, key].join('\u0000');
    const known = perSession.get(id) ?? { status: result.status as GrantProblemLine['status'], code: result.code, key, first: grantProblemText(result), sessionId: result.sessionId, name: result.name, categories: [] };
    known.categories.push(result.category);
    perSession.set(id, known);
  }
  const lines = new Map<string, GrantProblemLine & { key: string; first: string }>();
  for (const item of perSession.values()) {
    const id = [item.status, item.code, item.key, [...item.categories].sort().join(',')].join('\u0000');
    const line = lines.get(id) ?? { status: item.status, names: [], sessionIds: [], categories: item.categories, text: '', key: item.key, first: item.first };
    line.names.push(item.name);
    line.sessionIds.push(item.sessionId);
    lines.set(id, line);
  }
  return [...lines.values()].map(({ key, first, ...line }) => ({ ...line, text: reasonWords(key, first, line.categories) }));
}

/** The results as plain text, one line per outcome (the Copy button): "name (id) rm, kill: granted", "name (id) kill, rm: refused. <reason once>". */
export function grantResultsText(results: readonly BatchGrantResult[]): string {
  const granted = grantedBySession(results).map((item) => `${item.name} (${item.sessionId}) ${item.categories.join(', ')}: granted`);
  const problems = groupGrantProblems(results).map((line) => {
    const reason = line.text.replace(new RegExp(`^${PROBLEM_WORDS[line.status]}:?\\s*`, 'i'), '');
    return `${line.names.join(', ')} (${line.sessionIds.join(', ')}) ${line.categories.join(', ')}: ${line.status}${reason === '' ? '' : `. ${reason}`}`;
  });
  return [...granted, ...problems].join('\n');
}

/** A bypass of one session in the revoke list. */
export interface GrantEntry {
  sessionId: string;
  name: string;
  grant: CliGrantDto;
}

export interface GrantGroup {
  category: string;
  entries: GrantEntry[];
}

/** The bypasses grouped by category: the most numerous category first, then by name. */
export function groupGrants(entries: readonly GrantEntry[]): GrantGroup[] {
  const groups = new Map<string, GrantEntry[]>();
  for (const entry of entries) {
    groups.set(entry.grant.category, [...(groups.get(entry.grant.category) ?? []), entry]);
  }
  return [...groups.entries()].map(([category, list]) => ({ category, entries: list })).sort((a, b) => b.entries.length - a.entries.length || a.category.localeCompare(b.category));
}

/** "Remove 3 bypasses (rm 2, git-push 1) from 3 sessions". */
export function revokeConfirmLine(ticked: readonly GrantEntry[]): string {
  const parts = groupGrants(ticked).map((group) => `${group.category} ${group.entries.length}`);
  return `Remove ${bypassesOf(ticked.length)} (${parts.join(', ')}) from ${sessionsOf(new Set(ticked.map((entry) => entry.sessionId)).size)}`;
}

/** "1 revoked, 1 failed". */
export function revokeSummaryText(results: readonly BatchRevokeResult[]): string {
  const order: BatchRevokeStatus[] = ['revoked', 'refused', 'failed'];
  return order
    .flatMap((status) => {
      const count = results.filter((result) => result.status === status).length;
      return count === 0 ? [] : [`${count} ${status}`];
    })
    .join(', ');
}

/** The results as plain text, one line per bypass (the Copy button). */
export function revokeResultsText(results: readonly BatchRevokeResult[]): string {
  return results.map((result) => `${result.name} (${result.sessionId}) ${result.grantId}: ${result.status}${result.text === '' ? '' : `. ${result.text}`}`).join('\n');
}

/** A read that failed: the sessions it concerns and the server's words. */
export interface ReadProblemLine {
  names: readonly string[];
  text: string;
}

export interface MergedReadProblems {
  /** One line per failed read: the sessions, then what is specific to them. */
  lines: { who: string; text: string }[];
  /** The closing sentences every failed read ends with (the same fix), said once. Empty with one problem or when they share none. */
  shared: string;
}

const sentencesOf = (text: string): string[] => text.split(/(?<=[.!?])\s+/).filter((sentence) => sentence !== '');

/** Several failed reads in one message: the words of each folder, and the fix they all share once (QA3 R16: the same fix was repeated in one banner per folder). */
export function mergeReadProblems(problems: readonly ReadProblemLine[]): MergedReadProblems {
  const split = problems.map((problem) => sentencesOf(problem.text));
  let common = 0;
  if (problems.length > 1) {
    const shortest = Math.min(...split.map((sentences) => sentences.length));
    // At least one sentence stays on each line: the shared tail is never the whole message.
    while (common < shortest - 1 && split.every((sentences) => sentences[sentences.length - 1 - common] === split[0]?.[(split[0]?.length ?? 0) - 1 - common])) {
      common += 1;
    }
  }
  const first = split[0] ?? [];
  return {
    lines: problems.map((problem, index) => ({ who: problem.names.join(', '), text: (split[index] ?? []).slice(0, (split[index]?.length ?? 0) - common).join(' ') })),
    shared: first.slice(first.length - common).join(' '),
  };
}
