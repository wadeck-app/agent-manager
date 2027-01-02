import type { NoticeRowProps } from '@wadeck-app/dsl-ui';
import { getErrorMessage } from './errorText.js';
import { prose } from './log/prose.js';
import { plural } from '../shared.js';

export type NoticeTone = 'error' | 'warning' | 'info';

/** The longest one-line title of a notice (the panel shows the full `details` under it, never cut). */
export const SUMMARY_MAX = 70;

export interface NoticeItem {
  /** Stable id of the problem kind (React key). The dismissal is remembered by `details`, not by this key, so a changed text shows again. */
  key: string;
  tone: NoticeTone;
  /** One short sentence (<= SUMMARY_MAX characters). */
  summary: string;
  /** The full message: why, which file, what to do. Shown by the Details disclosure and used as the identity of a dismissal. */
  details: string;
  /** A command the user can run to fix it: the Copy fix button copies it. */
  fix?: string;
  /** Another button of the line ("Remove it from the address"). */
  action?: { label: string; run: () => void };
  /** A notice of the page itself (a refused action, a search note): dismissing it clears that state instead of being remembered by the browser session. */
  onDismiss?: () => void;
}

export const DISMISSED_KEY = 'agent-manager.dismissedNotices';

/** The first command between backticks of a message ("Fix: run `agent-manager start --detach`"), undefined when there is none. */
export function fixOf(text: string): string | undefined {
  return /`([^`]+)`/.exec(text)?.[1];
}

export interface ReadDismissed {
  dismissed: string[];
  /** A sentence when the dismissals could not be read (storage refused, or the stored text is not a list); empty otherwise. The panel says it. */
  problem: string;
}

/** The messages dismissed in this browser session. What cannot be read means nothing is dismissed (a notice is never hidden by accident) AND a problem sentence. */
export function readDismissed(): ReadDismissed {
  let raw: string | null;
  try {
    raw = window.sessionStorage.getItem(DISMISSED_KEY);
  } catch (error) {
    return { dismissed: [], problem: `${getErrorMessage(error)}; the dismissed notices are shown again. Allow site data for this page in the browser` };
  }
  if (raw === null) {
    return { dismissed: [], problem: '' };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return { dismissed: parsed.filter((entry): entry is string => typeof entry === 'string'), problem: '' };
    }
  } catch {
    // Reported below, with the key: the text is not JSON.
  }
  return { dismissed: [], problem: `the stored list of dismissed notices (key ${DISMISSED_KEY} of this browser session) is not a list; the dismissed notices are shown again and the next dismissal replaces it` };
}

export function isDismissed(item: NoticeItem, dismissed: readonly string[]): boolean {
  return item.onDismiss === undefined && dismissed.includes(item.details);
}

/** What a write to the browser storage came to: stored, or why it was not (the panel says "not remembered" with the reason). */
export type StoreResult = { stored: true } | { stored: false; reason: string };

function failure(error: unknown): StoreResult {
  return { stored: false, reason: getErrorMessage(error) };
}

/** Remembers the dismissal for this browser session only. A storage that refuses is returned, never swallowed: the caller says it is not remembered. */
export function dismissNotice(item: NoticeItem): StoreResult {
  try {
    const next = [...readDismissed().dismissed.filter((entry) => entry !== item.details), item.details];
    window.sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    return { stored: true };
  } catch (error) {
    return failure(error);
  }
}

/** Brings every dismissed notice back. A storage that refuses is returned: the dismissals it holds would come back hidden after a reload. */
export function restoreNotices(): StoreResult {
  try {
    window.sessionStorage.removeItem(DISMISSED_KEY);
    return { stored: true };
  } catch (error) {
    return failure(error);
  }
}

/**
 * The details as the row shows them: when the notice has a fix command (shown below with Copy fix), the "Fix: run `command`" sentence is left out of the text, so the fix is said once,
 * and no raw backtick is left.
 */
export function detailsText(item: Pick<NoticeItem, 'details' | 'fix'>): string {
  const text = item.fix === undefined ? item.details : item.details.replace(/\s*Fix: run `[^`]+`\.?/, '');
  return prose(text);
}

const ROW_VARIANT: Record<NoticeTone, NonNullable<NoticeRowProps['variant']>> = { error: 'danger', warning: 'warning', info: 'info' };

/** The props of the dsl-ui NoticeRow for a notice: the dismiss button keeps its name "Dismiss: <summary>", the fix is the command of the row (Copy fix copies it, nothing runs it). */
export function noticeRowProps(item: NoticeItem, onDismiss: (item: NoticeItem) => void): NoticeRowProps {
  return {
    variant: ROW_VARIANT[item.tone],
    summary: item.summary,
    details: detailsText(item),
    ...(item.fix === undefined ? {} : { command: item.fix }),
    ...(item.action === undefined ? {} : { action: { label: item.action.label, onRun: item.action.run } }),
    onDismiss: () => onDismiss(item),
    dismissLabel: 'Dismiss:',
  };
}

const SEVERITY: Record<NoticeTone, number> = { info: 0, warning: 1, error: 2 };

/** The most severe tone of a list (the colour of the notices button). 'info' for an empty list. */
export function worstTone(items: readonly NoticeItem[]): NoticeTone {
  return items.reduce<NoticeTone>((worst, item) => (SEVERITY[item.tone] > SEVERITY[worst] ? item.tone : worst), 'info');
}

function clip(text: string): string {
  return text.length <= SUMMARY_MAX ? text : `${text.slice(0, SUMMARY_MAX - 3)}...`;
}

function make(key: string, tone: NoticeTone, summary: string, details: string): NoticeItem {
  const fix = fixOf(details);
  return { key, tone, summary: clip(summary), details, ...(fix === undefined ? {} : { fix }) };
}

function unreadableSummary(text: string): string {
  const count = /^(\d+) registry file/.exec(text)?.[1];
  return count === undefined ? 'Registry files unreadable' : `${plural(Number(count), 'registry file', 'registry files')} unreadable`;
}

function ownedDownSummary(text: string): string {
  const count = /^(\d+) owned session/.exec(text)?.[1];
  const noun = count === undefined ? 'owned sessions' : plural(Number(count), 'owned session', 'owned sessions');
  return `${text.includes('daemon is not running') ? 'Daemon off' : 'Daemon not answering'}: ${noun} unavailable`;
}

export interface WorkspaceNoticeTexts {
  ownedDownText: string;
  ownedStateErrorText: string;
  unreadableText: string;
  guardrailsErrorText: string;
  userStateError: string;
  /** The daemon runs another version than the installed build (D62), or the comparison was not possible; empty or absent when there is nothing to say. */
  daemonStaleText?: string;
}

/** The persistent problems of the Agents workspace, one short notice each (the full text stays in `details`). Empty texts say nothing. */
export function workspaceNotices(texts: WorkspaceNoticeTexts): NoticeItem[] {
  const items: NoticeItem[] = [];
  if (texts.ownedDownText !== '') {
    items.push(make('owned-down', 'warning', ownedDownSummary(texts.ownedDownText), texts.ownedDownText));
  }
  if (texts.daemonStaleText !== undefined && texts.daemonStaleText !== '') {
    // Two commands: copied as one line (stop closes the live Web sessions, which can be resumed; the details say it).
    items.push({ ...make('daemon-stale', 'warning', texts.daemonStaleText.startsWith('daemon runs') ? 'Daemon runs an older version than installed' : 'Daemon version not checked', texts.daemonStaleText), fix: 'agent-manager stop && agent-manager start --detach' });
  }
  if (texts.ownedStateErrorText !== '') {
    items.push(make('owned-state', 'warning', 'Owned sessions file unusable', texts.ownedStateErrorText));
  }
  if (texts.unreadableText !== '') {
    items.push(make('unreadable', 'warning', unreadableSummary(texts.unreadableText), texts.unreadableText));
  }
  if (texts.guardrailsErrorText !== '') {
    items.push(make('guardrails', 'warning', 'Guardrail counters unreadable', texts.guardrailsErrorText));
  }
  if (texts.userStateError !== '') {
    items.push(make('user-state', 'warning', 'Pins and seen markers unavailable', texts.userStateError));
  }
  return items;
}

/** The Table page (and the Agents page above its workspace): the registry could not be listed, or some of its files could not be read. */
export function registryNotices(texts: { errorText: string; unreadableText: string }): NoticeItem[] {
  const items: NoticeItem[] = [];
  if (texts.errorText !== '') {
    items.push(make('registry-error', 'error', 'Sessions cannot be listed', texts.errorText));
  }
  if (texts.unreadableText !== '') {
    items.push(make('unreadable', 'warning', unreadableSummary(texts.unreadableText), texts.unreadableText));
  }
  return items;
}

export interface GuardrailProblem {
  file: string;
  message: string;
  hint: string;
}

/** The Guardrails page: the overview error, the kill switch that cannot be read, one notice per file that cannot be used (the file path is in the details). */
export function guardrailsNotices(input: { errorText: string; killSwitchError: string; problems: readonly GuardrailProblem[] }): NoticeItem[] {
  const items: NoticeItem[] = [];
  if (input.errorText !== '') {
    items.push(make('overview-error', 'error', 'Guardrails overview unavailable', input.errorText));
  }
  if (input.killSwitchError !== '') {
    items.push(make('kill-switch', 'error', 'Kill switch state unreadable', input.killSwitchError));
  }
  input.problems.forEach((problem, index) => {
    const name = problem.file.split(/[\\/]/).filter((part) => part !== '').pop() ?? problem.file;
    items.push(make(`problem-${index}`, 'warning', `${name}: ${problem.message}`, `${problem.file} ${problem.message}. ${problem.hint}`));
  });
  return items;
}

/** The short sentence of a refused action ("Could not pin the session: <why>"): what failed, without the server's long reason. */
export function actionSummary(message: string): string {
  const cut = message.indexOf(': ');
  return clip(cut > 0 ? message.slice(0, cut) : message);
}

/** The notices of the Guardrails page from the answer of its page source: a failed answer is one error, loading says nothing. */
export function guardrailsNoticesOf(overview: ({ ok: true } & { killSwitch: { errorText: string }; problems: readonly GuardrailProblem[] }) | { ok: false; errorText: string } | undefined): NoticeItem[] {
  if (overview === undefined) {
    return [];
  }
  return overview.ok ? guardrailsNotices({ errorText: '', killSwitchError: overview.killSwitch.errorText, problems: overview.problems }) : guardrailsNotices({ errorText: overview.errorText, killSwitchError: '', problems: [] });
}
