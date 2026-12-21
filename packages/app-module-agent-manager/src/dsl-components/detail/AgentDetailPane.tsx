import { CardsDock } from './CardsDock.js';
import { Composer } from './composer/Composer.js';
import { HcPermissionCard } from '../owned/HcPermissionCard.js';
import { PermissionCard } from '../owned/PermissionCard.js';
import { BannerStackProvider } from '../ui/BannerStack.js';
import { BannerStackSlot } from '../ui/BannerStackSlot.js';
import { LogViewer } from './log/LogViewer.js';
import { HorizontalStack, VerticalStack } from '@wadeck-app/dsl-ui';
import { useMyMessagesVariant } from './myMessages/MyMessagesContext.js';
import { MessageRail } from './myMessages/MessageRail.js';
import { StickyLastMessage } from './myMessages/StickyLastMessage.js';
import { useMyMessages } from './myMessages/myMessagesStore.js';
import { DetailLogAreaFork } from '@/dsl-forks/DetailLogAreaFork.js';
import { BannerStackSlotFork } from '@/dsl-forks/BannerStackSlotFork.js';
import type { AgentDetailProps } from './AgentDetail.js';

/** The pane under the header, for the variant of the A/B test my-messages in force. */
export function AgentDetailPane({ session, onThreadStarted, focusMessageId }: AgentDetailProps) {
  const variant = useMyMessagesVariant();
  const mine = useMyMessages(session.sessionId);
  const log = <LogViewer session={session} {...(onThreadStarted === undefined ? {} : { onThreadStarted })} {...(focusMessageId === undefined ? {} : { focusMessageId })} />;
  return (
    <BannerStackProvider>
      <VerticalStack gap="gap-0" fill data-agent-detail="">
        {/* The log keeps a usable minimum height (7rem) whatever the cards below take. */}
        <DetailLogAreaFork>
          {variant === 'sticky' ? <StickyLastMessage sessionId={session.sessionId} view={mine} /> : null}
          {variant === 'rail' ? (
            <HorizontalStack fill gap="gap-0">
              {log}
              <MessageRail view={mine} />
            </HorizontalStack>
          ) : (
            log
          )}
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
