import type { ReplyMarkerMode } from '../deps.js';
import { formatBytes } from './limits.js';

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
