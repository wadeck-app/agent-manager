import { Banner, NoticeList, NoticeRow, Text } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import type { AgentRow } from '../data/types.js';
import { endedBannerText } from '../logic/exitText.js';
import { lastResultNotice } from '../logic/lastResultNotice.js';
import { noticeRowProps } from '../logic/notices.js';
import type { OwnedSessionDto } from '../shared.js';
import { RESUME_TEXT } from './ownedTexts.js';
import { StderrTailDisplay } from '@/dsl-forks/StderrTailDisplay.js';
import { ToolNoteLinkError } from '@/dsl-forks/ToolNoteLinkError.js';
import { ToolNoteText } from '@/dsl-forks/ToolNoteText.js';

interface OwnedNoticesProps {
  session: AgentRow;
  /** The daemon record of the session, once read. */
  dto: OwnedSessionDto | undefined;
  resumable: boolean;
  /** Why the daemon record could not be read (empty: it could). */
  readError: string;
  /** A background session launched from agent-manager. */
  bg: boolean;
}

/** What the bar says about the state of the session before any button: interrupted, a failed hand-over, the last error, the exit, the tool note. */
export function OwnedNotices({ session, dto, resumable, readError, bg }: OwnedNoticesProps) {
  // The `at` of the error result the user dismissed: a later error (another `at`) shows again.
  const [dismissedAt, setDismissedAt] = useState<number | undefined>(undefined);
  // A Web turn that ended in an error (a refused model, an API error): until a later result is not an error, it is the first thing the user needs.
  const lastError = session.host === 'stream-json' && dto !== undefined ? lastResultNotice(dto) : undefined;
  const tool = session.tool;
  return (
    <>
      {session.ownedState === 'interrupted' ? (
        <Banner variant="warning">
          <Text block weight="medium" text="This session was interrupted: the daemon that ran it ended while it was live." />
          {/* The daemon's own note says the same in its words; the fixed text only fills in while it is not known yet. */}
          {dto?.note !== undefined && dto.note !== '' ? <Text block text={dto.note} /> : dto === undefined || resumable ? <Text block text={RESUME_TEXT} /> : null}
        </Banner>
      ) : null}
      {session.switchFailure !== undefined && !session.alive ? (
        <Banner variant="warning">
          <Text block weight="medium" text={`The last hand-over to ${session.switchFailure.target === 'hc' ? 'Terminal' : 'Web'} failed after the old host was stopped.`} />
          <Text block text={session.switchFailure.reason} />
          <Text block text="Nothing runs now. Use the Start button to try again on that host." />
        </Banner>
      ) : null}
      {lastError !== undefined && dismissedAt !== dto?.lastResult?.at ? (
        <NoticeList ariaLabel="Last result">
          <NoticeRow {...noticeRowProps(lastError, () => setDismissedAt(dto?.lastResult?.at))} />
        </NoticeList>
      ) : null}
      {session.ownedState === 'exited' && dto?.exit !== undefined ? (
        <Banner variant="info">
          <Text block text={endedBannerText(dto.exit, resumable)} />
          {dto.exit.stderrTail !== '' ? <StderrTailDisplay stderrTail={dto.exit.stderrTail} /> : null}
        </Banner>
      ) : null}
      {session.ownedState === 'exited' && dto !== undefined && !resumable && dto.note !== undefined && dto.note !== '' ? <Banner variant="info">{dto.note}</Banner> : null}
      {readError !== '' && (session.host === 'stream-json' || bg) ? <Banner variant="warning">{`The daemon record of this session could not be read, so some actions may be missing. ${readError}`}</Banner> : null}

      {tool !== undefined && session.toolNote !== undefined && session.toolNote !== '' ? (
        session.toolLink === 'error' ? (
          <ToolNoteLinkError>
            <Banner variant="warning">
              <Text text={session.toolNote} />
            </Banner>
          </ToolNoteLinkError>
        ) : (
          <ToolNoteText>{session.toolNote}</ToolNoteText>
        )
      ) : null}
      {bg && dto?.observeError !== undefined ? <Banner variant="warning">{`The daemon could not read the state of background sessions (claude agents --json), so the state shown may be stale: ${dto.observeError}`}</Banner> : null}
    </>
  );
}
