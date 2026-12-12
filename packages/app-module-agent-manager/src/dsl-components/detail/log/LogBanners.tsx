import type { ReactNode } from 'react';
import { Banner, PendingButton, Text, VerticalStack } from '../deps.js';
import type { useLog } from './useLog.js';

interface LogBannersProps {
  /** The sub-agent list could not be read: said here while the rail has no sub-agent to show it under. */
  subagentsNote: string | undefined;
  /** The search for the anchor message of a thread ended without it (absent: nothing to say). */
  anchorNote: { variant: 'warning' | 'danger'; text: string } | undefined;
  problem: ReturnType<typeof useLog>['problem'];
  loaded: boolean;
  onRetry: ReturnType<typeof useLog>['retry'];
  /** Drawn between the anchor note and the load problem (the locate banner of a sub-agent). */
  children?: ReactNode;
}

/** What the log says above its rows when something went wrong: sub-agents unreadable, anchor message not found, the log could not be loaded or refreshed. */
export function LogBanners({ subagentsNote, anchorNote, problem, loaded, onRetry, children }: LogBannersProps) {
  return (
    <>
      {subagentsNote !== undefined ? <p className={`border-b border-border px-3 py-1.5 text-xs text-warning-text`}>{subagentsNote}</p> : null}
      {anchorNote !== undefined ? (
        <VerticalStack paddingX="md" paddingTop="md">
          <Banner variant={anchorNote.variant}>{anchorNote.text}</Banner>
        </VerticalStack>
      ) : null}
      {children}
      {problem !== undefined ? (
        <VerticalStack paddingX="md" paddingTop="md">
          <Banner variant="danger" action={<PendingButton icon="refresh-cw" label="Retry" onAction={onRetry} />}>
            <Text text={problem.source === 'older' ? 'Older entries could not be loaded. ' : loaded ? 'The log could not be refreshed, the entries below are the last ones received. ' : 'The log could not be loaded. '} weight="medium">
              <Text text={`${problem.message} ${problem.hint}`} />
            </Text>
          </Banner>
        </VerticalStack>
      ) : null}
    </>
  );
}
