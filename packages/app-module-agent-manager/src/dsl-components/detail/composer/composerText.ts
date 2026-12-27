import type { ReplyMarkerMode } from '#dsl-components/detail/deps.js';
import { formatBytes } from './images/limits.js';

// The field is disabled while a resume runs: the placeholder says when it comes back (the banner above says what happens).
const RESUMING_PLACEHOLDER = 'Resuming: you can type again when it is done';

/** What goes in front of the text, as the status says (the replyMarker setting of config.yml, none by default): never claims a marker that is not sent. */
const MARKER_SENTENCE: Record<ReplyMarkerMode, string> = {
  none: 'Sent as typed, with no marker line.',
  short: 'A short marker line ([agent-manager-web #id]) is added before the text.',
  full: 'A marker line ([web reply via agent-manager #id]) is added before the text.',
};

// An unknown setting (null: the status could not read it, the banner says why) says nothing rather than something wrong.
export function markerSentence(marker: ReplyMarkerMode | null | undefined): string {
  return marker === null || marker === undefined ? '' : MARKER_SENTENCE[marker];
}

interface PlaceholderInput {
  resuming: boolean;
  inactive: boolean;
  interruptArmed: boolean;
  /** A phone, or under about 900 px: the long hint would wrap to a second line that the one-line field clips. */
  short: boolean;
}

export function composerPlaceholder({ resuming, inactive, interruptArmed, short }: PlaceholderInput): string {
  if (resuming) {
    return RESUMING_PLACEHOLDER;
  }
  if (inactive) {
    return 'Sending is not possible, see the message above';
  }
  if (interruptArmed) {
    return 'Interrupt now is armed: Enter sends and aborts the running tool call';
  }
  return short ? 'Message the agent' : 'Message the agent (Enter sends, Shift+Enter adds a line)';
}

interface Limits {
  maxImages: number;
  maxImageBytes: number;
  maxBodyBytes: number;
}

/** The accessible name and the tooltip of the attach button: the limits are said where they matter, and as the counter once an image is attached. */
export function attachCopy(limits: Limits | undefined, imageCount: number, inactive: boolean): { name: string; tip: string } {
  const limitsText = limits === undefined ? '' : `Up to ${limits.maxImages} images of ${formatBytes(limits.maxImageBytes)} each, ${formatBytes(limits.maxBodyBytes)} in all.`;
  return {
    name: imageCount > 0 && limits !== undefined ? `Attach images (${imageCount} of ${limits.maxImages} attached)` : 'Attach images',
    tip: inactive ? 'Attach images: the session cannot receive messages' : limitsText === '' ? 'Attach images' : `Attach images. ${limitsText}`,
  };
}

/** The tooltip of Send (false when the reason Send waits is already shown on the button). */
export function sendTip(input: { waiting: boolean; attaching: boolean; interruptArmed: boolean; markerTip: string }): string | false {
  if (input.waiting) {
    return false;
  }
  if (input.attaching) {
    return 'Waiting for the image to be prepared';
  }
  return `${input.interruptArmed ? 'Interrupts the running tool call right away, no further question. Enter or Ctrl+Enter.' : 'Enter or Ctrl+Enter.'}${input.markerTip === '' ? '' : ` ${input.markerTip}`}`;
}

// The built-in commands of the Claude Code prompt: typed in a message they are NOT run, the agent receives them as text (AGENT-102). A fixed list, so that a path such as /etc/hosts is never taken for a command.
const SLASH_COMMANDS = new Set(['resume', 'clear', 'compact', 'model', 'config', 'help', 'init', 'review', 'cost', 'status', 'exit', 'quit', 'login', 'logout', 'agents', 'memory', 'permissions', 'mcp', 'hooks', 'ide', 'vim', 'doctor', 'bug', 'rewind', 'export', 'context', 'usage', 'terminal-setup']);

/** The Claude Code command a message starts with (without the slash), '' when it starts with none. */
export function slashCommandOf(text: string): string {
  const match = /^\s*\/([a-z][a-z-]*)(?=\s|$)/i.exec(text);
  const name = match?.[1]?.toLowerCase() ?? '';
  return SLASH_COMMANDS.has(name) ? name : '';
}

/** What the composer says before such a message is sent: it is sent as text, the command is not run. */
export function slashCommandNote(name: string): string {
  return `/${name} is a Claude Code command: sent from here it reaches the agent as plain text and is not run. Type it in the terminal of the session.`;
}

/** Claude Code says a dialog is open in the terminal of the session (the registry says it: "waiting" for "dialog open"). */
export function dialogOpenOf(session: { alive: boolean; status: string; reason: string }): boolean {
  return session.alive && session.status === 'waiting' && /dialog/i.test(session.reason);
}

/** What the composer says while a dialog waits in the terminal. Said from the registry only: what the dialog is, is not known here. */
export const DIALOG_OPEN_NOTE = 'Claude Code reports a dialog open in the terminal of this session. A message sent from here may go to that dialog instead of the agent, and this page cannot close it: answer it in the terminal (Hand over to Terminal).';
