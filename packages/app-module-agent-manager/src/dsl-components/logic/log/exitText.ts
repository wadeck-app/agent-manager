import type { OwnedExitDto } from '#dsl-components/shared.js';

/** What the process did, from the exit record: the code, else the signal, else nothing. */
function detail(exit: OwnedExitDto): string {
  return exit.code !== null ? `exit code ${exit.code}` : exit.signal !== null ? `signal ${exit.signal}` : '';
}

/** Why the session ended, in plain words, from who ended it (`by`) and how the process went (`cause`). No advice here. */
function reason(exit: OwnedExitDto): string {
  if (exit.by === 'daemon-shutdown') {
    return 'The agent-manager daemon was stopped, which closed this session.';
  }
  if (exit.by === 'user') {
    return 'You stopped this session.';
  }
  const info = detail(exit);
  const paren = (extra: string): string => (extra === '' ? '' : ` (${extra})`);
  switch (exit.cause) {
    case 'crashed':
      return `The claude process crashed${paren(info)}.`;
    case 'exited':
    case 'closed':
      return `The claude process ended on its own${paren(info)}.`;
    case 'killed':
      return `The claude process was killed${paren(info)}.`;
    case 'spawn-failed':
      return 'The claude process could not be started.';
    default:
      // A cause this page does not know is shown raw, never hidden.
      return `The claude process ended${paren([exit.cause, info].filter((part) => part !== '').join(', '))}.`;
  }
}

/** The banner of an owned session whose process ended: why, then whether Resume brings the conversation back. */
export function endedBannerText(exit: OwnedExitDto, resumable: boolean): string {
  return `${reason(exit)} ${resumable ? 'Nothing is lost: Resume brings the conversation back.' : 'It cannot be resumed from here.'}`;
}
