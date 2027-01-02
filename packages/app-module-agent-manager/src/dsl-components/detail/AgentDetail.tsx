import type { AgentRow } from '../data/types.js';
import type { LogViewerProps } from './log/LogViewer.js';
import { VerticalStack } from '@wadeck-app/dsl-ui';
import { CardsDock } from './CardsDock.js';
import { Composer } from './composer/Composer.js';
import { HcPermissionCard } from '../owned/permission/HcPermissionCard.js';
import { PermissionCard } from '../owned/permission/PermissionCard.js';
import { BannerStackProvider } from '../ui/banner/BannerStack.js';
import { BannerStackSlot } from '../ui/banner/BannerStackSlot.js';
import { LogViewer } from './log/LogViewer.js';
import { DetailLogAreaFork } from '#dsl-forks/DetailLogAreaFork.js';
import { BannerStackSlotFork } from '#dsl-forks/BannerStackSlotFork.js';

/**
 * What the detail pane shows under the header: the log of the session (scrolls inside, with the sub-agent panel beside it), the permission requests of a Web session
 * launched from agent-manager, and the reply box (fixed at the bottom).
 */
export interface AgentDetailProps {
  session: AgentRow;
  /** A thread was started from a message of the log: the page lists and selects it. */
  onThreadStarted?: LogViewerProps['onThreadStarted'];
  /** The uuid of the message the log must bring into view (the link back from a thread). */
  focusMessageId?: string;
}

export function AgentDetail({ session, onThreadStarted, focusMessageId }: AgentDetailProps) {
  return (
    <BannerStackProvider>
      <VerticalStack gap="gap-0" fill data-agent-detail="">
        {/* The log keeps a usable minimum height (7rem) whatever the cards below take. */}
        <DetailLogAreaFork>
          <LogViewer session={session} {...(onThreadStarted === undefined ? {} : { onThreadStarted })} {...(focusMessageId === undefined ? {} : { focusMessageId })} />
        </DetailLogAreaFork>
        <CardsDock>
          <PermissionCard key={session.sessionId.toLowerCase()} session={session} />
          <HcPermissionCard key={`hc-${session.sessionId.toLowerCase()}`} session={session} />
        </CardsDock>
        <BannerStackSlotFork>
          <BannerStackSlot />
        </BannerStackSlotFork>
        <Composer session={session} />
      </VerticalStack>
    </BannerStackProvider>
  );
}
