import type { AdoptCheckDto, AdoptReadinessDto, SessionRowDto } from '#dsl-components/shared.js';
import { isOwned } from '../owned.js';

/*
 * The adoption of an EXTERNAL session (#71 slice A, research/adopt-external.md): a session of the Claude Code registry that the daemon did not start is resumed as a
 * Web session, same id, so this page can answer it. This file only words the situation: the daemon decides (it looks again when the button is clicked).
 */

/** How often the dialog asks the daemon whether the process the user was told to exit has ended. */
export const ADOPT_POLL_MS = 2000;

export const STOP_LABEL = 'Stop this process and adopt';

/** The header offers Adopt for a discovered session whose process is alive (an ended one is adopted from "not in the list"). */
export function canAdopt(session: Pick<SessionRowDto, 'launchedBy' | 'alive'>): boolean {
  return !isOwned(session) && session.alive;
}

export type AdoptViewKind = 'ready' | 'waiting' | 'refused';

/** Slice B: the danger action of a process in another terminal. The daemon proves the identity again when it is clicked; this is what the page shows. */
export interface StopOffer {
  label: string;
  /** The identity proof of the moment holds (a claude program whose start time matches the registry): the typed confirmation is offered. */
  available: boolean;
  /** Why it is not offered. */
  reason: string;
  /** What ending it does, one paragraph each. */
  lines: string[];
  /** What the person may type to confirm: the short session id or the pid. */
  words: string[];
  /** The label of the typed field. */
  fieldLabel: string;
}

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
  /** Only for a process in another terminal: the danger action "Stop this process and adopt". */
  stop?: StopOffer;
}

const EXIT_HOW = 'Exit it in its terminal: press Ctrl+C twice (or type /exit).';

function resumeLine(check: AdoptCheckDto): string {
  const model = check.model === undefined ? 'the Claude Code default model (the transcript names none)' : `the model ${check.model}`;
  const mode = check.permissionMode === undefined || check.permissionMode === 'bypassPermissions' ? 'the default permission mode (it asks in this page)' : `the permission mode ${check.permissionMode}`;
  return `It resumes in ${check.cwd ?? 'its folder'} with ${model} and ${mode}.`;
}

/** Whether what the person typed confirms the end of the process: the words of the daemon, compared without case or spaces (the daemon checks again). */
export function confirmsStop(typed: string, words: readonly string[]): boolean {
  const value = typed.trim().toLowerCase();
  return value !== '' && words.some((word) => word.toLowerCase() === value);
}

function stopOffer(check: AdoptCheckDto): StopOffer {
  const kill = check.kill;
  const words = kill?.confirmWith ?? [];
  const named = kill?.processName === undefined ? 'the claude process' : `the ${kill.processName} process`;
  const since = kill?.startedAt === undefined ? '' : ` started ${kill.startedAt}`;
  return {
    label: STOP_LABEL,
    available: kill?.available === true,
    reason: kill === undefined ? 'the daemon did not report whether this process can be identified: update agent-manager (agent-manager cli update) and restart the daemon' : (kill.reason ?? ''),
    lines: [
      `This ends ${named} (pid ${check.pid ?? '?'}${since}) and every process it started, by pid, from here. Only a claude program whose start time matches the registry is ended; agent-manager checks that again just before it acts.`,
      'A tool it runs may be cut half-way or keep running unseen (a command that detached itself from claude survives), the prompt you are typing in its terminal is lost, and the result of a running turn never reaches the conversation. The terminal window of that process stays open at a shell prompt, or closes: it is not agent-manager\'s.',
    ],
    words,
    fieldLabel: words.length === 0 ? 'Type the short session id or the pid to confirm' : `Type ${words.join(' or ')} to confirm`,
  };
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
      lines: [`It runs in a process agent-manager did not start (pid ${check.pid ?? '?'}), not in a herdr-core terminal${check.hcReason === undefined ? '' : ` (${check.hcReason})`}. agent-manager never ends a process it does not own unless you ask below.`, `${EXIT_HOW} This page checks every ${ADOPT_POLL_MS / 1000} seconds and enables Adopt as soon as the process has ended.`, resumeLine(check)],
      reasons: [],
      confirmLabel: 'Waiting for the process to exit',
      danger: false,
      canConfirm: false,
      stop: stopOffer(check),
    };
  }
  if (check.state === 'bg' && check.bg?.jobId === undefined) {
    return refused('This background session cannot be stopped from here', [`It is a background session (pid ${check.pid ?? '?'}) but ${check.bg?.reason ?? 'the supervisor does not list its job'}. agent-manager does not end a supervisor process by pid.`, 'Run claude agents to see it, stop it with claude stop <job> (or exit it in claude attach <job>), then adopt again.']);
  }
  const reasons = (check.state === 'hc' || check.state === 'bg') && hint !== undefined && hint.state !== 'free' ? hint.reasons : [];
  const where =
    check.state === 'bg'
      ? `It is the background session ${check.bg?.jobId ?? '?'} of the Claude Code supervisor (pid ${check.pid ?? '?'}). Adopting runs claude stop ${check.bg?.jobId ?? '?'} (the supervisor ends the process, the conversation is kept; when something runs, only after your confirmation), then resumes the same session id and conversation as a Web session. The finished job stays in claude agents: remove it there with claude rm ${check.bg?.jobId ?? '?'} so nobody attaches to it by mistake.`
      : check.state === 'hc'
      ? `It runs in the herdr-core terminal ${check.terminal ?? '?'} (pid ${check.pid ?? '?'}). Adopting ends it there (Ctrl+C twice when it is idle; when something runs, only after your confirmation, hc kill closes the whole terminal), then resumes the same session id and conversation as a Web session. Unlike a hand-over from Web to Terminal (the daemon removes the finished terminal itself), the finished terminal stays in herdr-core after an adoption: remove it with hc rm ${check.terminal ?? '<terminal>'} when you no longer need it.`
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
