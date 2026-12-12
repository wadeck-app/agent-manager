import { Banner, ButtonAction, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { AgentDetail } from '../detail/AgentDetail.js';
import { DetailHeader } from '../detail/DetailHeader.js';
import { NotListedAdopt } from '../owned/NotListedAdopt.js';
import { OwnedActionProvider } from '../owned/OwnedAction.js';
import type { OwnedChange } from './useOwnedRows.js';
import type { OwnedSessionDto, SessionRowDto } from '../shared.js';

interface DetailPaneProps {
  selected: SessionRowDto | undefined;
  /** The id the address names (possibly a session the list does not hold). */
  selectedId: string | undefined;
  loading: boolean;
  rowCount: number;
  now: number;
  busy: boolean;
  /** The name of the source of a fork, from the rows of the list (undefined when the source is not listed any more). */
  sourceName: (sessionId: string) => string | undefined;
  /** The message a thread links back to, when the open session is its source. */
  focusMessageId: string | undefined;
  onClose: () => void;
  onTogglePin: (pinned: boolean) => void;
  onMarkSeen: () => void;
  onOwnedChange: (change: OwnedChange) => void;
  onForked: (session: OwnedSessionDto) => void;
  onOpenSource: (id: string) => void;
  onLocateAnchor: (sessionId: string, messageId: string) => void;
}

/** The right pane: the open session (header, log, reply box), or why there is none (not listed, no agent, nothing selected). */
export function DetailPane({ selected, selectedId, loading, rowCount, now, busy, sourceName, focusMessageId, onClose, onTogglePin, onMarkSeen, onOwnedChange, onForked, onOpenSource, onLocateAnchor }: DetailPaneProps) {
  if (selected !== undefined) {
    return (
      <OwnedActionProvider>
        <DetailHeader
          session={selected}
          now={now}
          busy={busy}
          onBack={onClose}
          onTogglePin={onTogglePin}
          onMarkSeen={onMarkSeen}
          onOwnedChange={onOwnedChange}
          onForgotten={onClose}
          onForked={onForked}
          onOpenSource={onOpenSource}
          onLocateAnchor={onLocateAnchor}
          {...(selected.forkedFrom === undefined ? {} : { forkedFrom: { id: selected.forkedFrom, name: sourceName(selected.forkedFrom) } })}
        />
        <AgentDetail session={selected} onThreadStarted={onForked} {...(focusMessageId === undefined ? {} : { focusMessageId })} />
      </OwnedActionProvider>
    );
  }
  if (selectedId !== undefined && !loading) {
    return (
      <VerticalStack fill gap="gap-3" padding="md">
        <Banner variant="warning">The session {selectedId} is not in the list: it may have ended, or the filter above hides the ended sessions.</Banner>
        <HorizontalStack gap="gap-2" wrap>
          <NotListedAdopt sessionId={selectedId} />
          <ButtonAction variant="secondary" label="Close this session" onClick={onClose} />
        </HorizontalStack>
      </VerticalStack>
    );
  }
  if (!loading && rowCount === 0) {
    return (
      <VerticalStack fill align="items-center" gap="gap-1" padding="lg">
        <Text text="No agent" weight="medium" />
        <Text text="Its log and a box to reply to it will open here once a session is listed." />
      </VerticalStack>
    );
  }
  return (
    <VerticalStack fill align="items-center" gap="gap-1" padding="lg">
      <Text text="Select an agent" weight="medium" />
      <Text text="Its log and a box to reply to it open here. J and K move in the list, Enter goes to the reply box, ? lists the shortcuts." />
    </VerticalStack>
  );
}
