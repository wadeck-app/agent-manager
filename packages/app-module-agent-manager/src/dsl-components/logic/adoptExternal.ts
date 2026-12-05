import type { AdoptCheckDto, AdoptReadinessDto, SessionRowDto } from '../shared.js';
import { isOwned } from './owned.js';

/*
 * The adoption of an EXTERNAL session (#71 slice A, research/adopt-external.md): a session of the Claude Code registry that the daemon did not start is resumed as a
 * Web session, same id, so this page can answer it. This file only words the situation: the daemon decides (it looks again when the button is clicked).
 */

/** How often the dialog asks the daemon whether the process the user was told to exit has ended. */
export const ADOPT_POLL_MS = 2000;

/** The header offers Adopt for a discovered session whose process is alive (an ended one is adopted from "not in the list"). */
export function canAdopt(session: Pick<SessionRowDto, 'launchedBy' | 'alive'>): boolean {
  return !isOwned(session) && session.alive;
}

export type AdoptViewKind = 'ready' | 'waiting' | 'refused';

export interface AdoptView {
  kind: AdoptViewKind;
  title: string;
  /** What is going to happen and what the person has to do, one paragraph each. */
  lines: string[];
  /** What the page thinks is running (hc only): the reasons the adoption interrupts something. Empty when free. */
  reasons: string[];
  confirmLabel: string;
  /** Something runs or cannot be told: the confirm button is red and says "anyway". */
  danger: boolean;
  /** The confirm button is enabled. */
  canConfirm: boolean;
}

const EXIT_HOW = 'Exit it in its terminal: press Ctrl+C twice (or type /exit).';

function resumeLine(check: AdoptCheckDto): string {
  const model = check.model === undefined ? 'the Claude Code default (the transcript names none)' : check.model;
  const mode = check.permissionMode === undefined || check.permissionMode === 'bypassPermissions' ? 'the default mode (it asks in this page)' : check.permissionMode;
  return `It resumes in ${check.cwd ?? 'its folder'} with the model ${model} and the permission mode ${mode}.`;
}

/** The dialog for what the daemon found. `hint` is the readiness of the list row: only a hint, the daemon computes it again at the click. */
export function adoptViewOf(check: AdoptCheckDto, hint: AdoptReadinessDto | undefined): AdoptView {
  const refused = (title: string, lines: string[]): AdoptView => ({ kind: 'refused', title, lines, reasons: [], confirmLabel: 'Adopt', danger: false, canConfirm: false });
  if (check.state === 'owned') {
    return refused('Already in the list', [check.message, 'Use its own buttons: Resume for an ended session, the hand-over button to change its host.']);
  }
  if (check.state === 'held') {
    return refused('Several processes hold this session', [check.message, 'Two claude processes on one conversation lose messages: agent-manager adopts it only when one process is left.']);
  }
  if (check.blocked !== undefined) {
    return refused('This session cannot be adopted', [check.blocked.reason, check.blocked.fix]);
  }
  if (check.state === 'other-terminal') {
    return {
      kind: 'waiting',
      title: 'Exit the session first',
      lines: [`It runs in a process agent-manager did not start (pid ${check.pid ?? '?'}), not in a herdr-core terminal${check.hcReason === undefined ? '' : ` (${check.hcReason})`}. agent-manager never ends a process it does not own.`, `${EXIT_HOW} This page checks every ${ADOPT_POLL_MS / 1000} seconds and enables Adopt as soon as the process has ended.`, resumeLine(check)],
      reasons: [],
      confirmLabel: 'Waiting for the process to exit',
      danger: false,
      canConfirm: false,
    };
  }
  const reasons = check.state === 'hc' && hint !== undefined && hint.state !== 'free' ? hint.reasons : [];
  const where =
    check.state === 'hc'
      ? `It runs in the herdr-core terminal ${check.terminal ?? '?'} (pid ${check.pid ?? '?'}). Adopting ends it there (Ctrl+C twice when it is idle; when something runs, only after your confirmation, hc kill closes the whole terminal), then resumes the same session id and conversation as a Web session.`
      : 'Its process has ended. Adopting resumes the same session id and conversation as a Web session.';
  return {
    kind: 'ready',
    title: 'Adopt this session into Web?',
    lines: [where, resumeLine(check)],
    reasons,
    confirmLabel: reasons.length > 0 ? 'Adopt anyway' : 'Adopt',
    danger: reasons.length > 0,
    canConfirm: true,
  };
}
