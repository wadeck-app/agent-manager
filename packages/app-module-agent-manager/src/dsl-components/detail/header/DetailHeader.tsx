import { useEffect, useState } from 'react';
import type { AgentRow } from '#dsl-components/data/types.js';
import { ForkDialog } from '#dsl-components/launch/ForkDialog.js';
import { FORK_MEANING, forkBlockedReason } from '#dsl-components/logic/forms/forkForm.js';
import { threadChipText } from '#dsl-components/logic/forms/threadForm.js';
import type { OwnedSessionDto } from '#dsl-components/shared.js';
import { ButtonAction, HorizontalStack, Icon, IconButton, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { BlockedChip } from './BlockedChip.js';
import { LivenessChip } from './LivenessChip.js';
import { LogFilterMenu } from '../log/filters/LogFilterMenu.js';
import { AdoptAction } from '#dsl-components/owned/handover/AdoptAction.js';
import { OwnedBar } from '#dsl-components/owned/bar/OwnedBar.js';
import type { OwnedChange } from '#dsl-components/workspace/state/useOwnedRows.js';
import { HeaderActions } from './HeaderActions.js';
import { HeaderLine } from './HeaderLine.js';
import { useSessionStatus } from '../status/model/useSessionStatus.js';

export interface DetailHeaderProps {
  session: AgentRow;
  now: number;
  /** An action of this header is running: its buttons wait. */
  busy: boolean;
  onBack: () => void;
  onTogglePin: (pinned: boolean) => void;
  onMarkSeen: () => void;
  /** The daemon confirmed a Stop, Resume or Forget of an owned session. */
  onOwnedChange: (change: OwnedChange) => void;
  /** The owned session was forgotten: leave its detail. */
  onForgotten: () => void;
  /** The daemon started a fork of this session: the page lists and selects it. */
  onForked: (session: OwnedSessionDto) => void;
  /** This session is a fork: the source (its name when it is in the list, else undefined) and a way to open it. */
  forkedFrom?: { id: string; name: string | undefined };
  onOpenSource: (id: string) => void;
  /** This session is a thread: opens the source and brings the message it stops at into view. Absent: no link. */
  onLocateAnchor?: (sessionId: string, messageId: string) => void;
}

/** Name, folder, state, harness, pid and the two actions of the selected session. The back button only exists on a narrow screen (stacked panes). */
export function DetailHeader({ session, now, busy, onBack, onTogglePin, onMarkSeen, onOwnedChange, onForgotten, onForked, forkedFrom, onOpenSource, onLocateAnchor }: DetailHeaderProps) {
  const canMarkSeen = session.state === 'done';
  // The status line data: the live one of the log poll, else the one of the session row (one source at a time).
  const status = useSessionStatus(session);
  // The id of the session the dialog was opened for: selecting another session closes it (a dialog never forks a session the user did not click on).
  const [forkFor, setForkFor] = useState<string | undefined>(undefined);
  const forkId = session.sessionId.toLowerCase();
  // Leaving the session forgets the dialog (coming back does not reopen it).
  useEffect(() => setForkFor(undefined), [forkId]);
  const forkBlocked = forkBlockedReason(session);
  // The element of the header line the controls of an owned session are drawn into (the one-line looks).
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const actions = <HeaderActions busy={busy} onFork={() => setForkFor(forkId)} forkBlocked={forkBlocked} forkMeaning={FORK_MEANING} pinned={session.pinned} onTogglePin={() => onTogglePin(!session.pinned)} canMarkSeen={canMarkSeen} onMarkSeen={onMarkSeen} />;
  // A permission request of a Web session is already shown by its card under the log: the reason would say the same a third time.
  const reasonLine =
    session.state === 'needs-you' && session.reason !== '' && !(session.host === 'stream-json' && session.pendingPermissions > 0) ? <Text text={session.reason} size="xs" tone="warning" /> : null;
  const originLine =
    session.threadOf !== undefined ? (
          <HorizontalStack gap="gap-2" align="items-center" data-thread-of="">
            <Text text={threadChipText(forkedFrom?.name, session.threadOf.quote, session.threadOf.messageId)} size="xs" tone="muted" truncate />
            {onLocateAnchor !== undefined ? (
              <ButtonAction variant="link" size="xs" label="Go to the message" ariaLabel="Go to the message in the original" onClick={() => onLocateAnchor(session.threadOf!.sessionId, session.threadOf!.messageId)} />
            ) : null}
          </HorizontalStack>
        ) : forkedFrom === undefined ? null : (
          <HorizontalStack gap="gap-1" align="items-center" data-forked-from="">
            <Icon name="git-fork" size="sm" invisible />
            <Text text="forked from " />
            {forkedFrom.name === undefined ? (
              <Tooltip content={`${forkedFrom.id}: not in the list (ended or forgotten)`}>
                <Text text={`${forkedFrom.id.slice(0, 8)} (not in the list)`} size="xs" />
              </Tooltip>
            ) : (
              <ButtonAction variant="link" size="xs" label={forkedFrom.name} onClick={() => onOpenSource(forkedFrom.id)} />
            )}
          </HorizontalStack>
        );
  // The key differs from the one of OwnedBar below (the lower-cased session id): two siblings with one key make React duplicate one of them in the DOM.
  const forkDialog = forkFor === forkId ? <ForkDialog key={`fork-${forkId}`} session={session} onClose={() => setForkFor(undefined)} onForked={onForked} /> : null;
  // The one-line header: everything on one line, the actions at its right; only what has something to say gets a line under it (a fork or thread origin, a warning, a reason).
  return (
    <VerticalStack as="header" data-header-layout="line">
      <VerticalStack gap="gap-1" padding="md" ariaLabel="Session details" data-header-layout="">
        <HorizontalStack gap="gap-2" wrap align="items-center">
          <HorizontalStack as="div" data-back-button="">
            <IconButton icon="arrow-left" aria-label="Back to the list" onClick={onBack} />
          </HorizontalStack>
          <HeaderLine session={session} status={status} now={now} />
          {/* The action icons wrap onto a second row on a narrow screen instead of leaving the viewport. */}
          <HorizontalStack gap="gap-1" align="items-center" justify="justify-end" wrap>
            {/* The controls of an owned session are drawn here by its bar (a portal), as icons. */}
            <HorizontalStack as="div" elementRef={setSlot} data-portal-slot="">
              <></>
            </HorizontalStack>
            <LivenessChip session={session} />
            <AdoptAction session={session} />
            <BlockedChip sessionId={session.sessionId} blocks={session.guardrailBlocks} />
            {actions}
            <LogFilterMenu sessionId={session.sessionId} />
          </HorizontalStack>
        </HorizontalStack>
        {originLine}
        {status.statusNote === undefined || status.statusNote === '' ? null : (
          <HorizontalStack as="div" gap="gap-1" align="items-center" data-status-note="">
            <Icon name="triangle-alert" size="sm" tone="warning" invisible />
            <Text text={status.statusNote} size="xs" tone="warning" />
          </HorizontalStack>
        )}
        <OwnedBar key={session.sessionId.toLowerCase()} session={session} onChange={onOwnedChange} onForgotten={onForgotten} inline={{ slot }} />
        {reasonLine}
        {forkDialog}
      </VerticalStack>
    </VerticalStack>
  );
}
