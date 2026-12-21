import { CardsDock } from './CardsDock.js';
import { Composer } from './composer/Composer.js';
import { HcPermissionCard } from '../owned/HcPermissionCard.js';
import { PermissionCard } from '../owned/PermissionCard.js';
import { BannerStackProvider } from '../ui/BannerStack.js';
import { BannerStackSlot } from '../ui/BannerStackSlot.js';
import { LogViewer } from './log/LogViewer.js';
import { HorizontalStack, VerticalStack } from '@wadeck-app/dsl-ui';
import { useMyMessagesVariant } from './myMessages/MyMessagesContext.js';
import { MessageGutter } from './myMessages/MessageGutter.js';
import { MessageStripe } from './myMessages/MessageStripe.js';
import { useRecentShortcut } from './myMessages/openRequests.js';
import { StickyLastMessage } from './myMessages/StickyLastMessage.js';
import { useMyMessages } from './myMessages/myMessagesStore.js';
import { DetailLogAreaFork } from '@/dsl-forks/DetailLogAreaFork.js';
import { BannerStackSlotFork } from '@/dsl-forks/BannerStackSlotFork.js';
import type { AgentDetailProps } from './AgentDetail.js';

/** The pane under the header, for the variant of the A/B test my-messages in force. */
export function AgentDetailPane({ session, onThreadStarted, focusMessageId }: AgentDetailProps) {
  const variant = useMyMessagesVariant();
  const mine = useMyMessages(session.sessionId);
  useRecentShortcut(session.sessionId, variant === 'recent');
  const log = <LogViewer session={session} {...(onThreadStarted === undefined ? {} : { onThreadStarted })} {...(focusMessageId === undefined ? {} : { focusMessageId })} />;
  return (
    <BannerStackProvider>
      <VerticalStack gap="gap-0" fill data-agent-detail="">
        {/* The log keeps a usable minimum height (7rem) whatever the cards below take. */}
        <DetailLogAreaFork>
          {variant === 'sticky' ? <StickyLastMessage sessionId={session.sessionId} view={mine} /> : null}
          {variant === 'gutter' || variant === 'bookmarks' || variant === 'stripe' ? (
            <HorizontalStack fill gap="gap-0" align="items-stretch">
              {variant === 'stripe' ? null : <MessageGutter sessionId={session.sessionId} view={mine} mode={variant === 'bookmarks' ? 'bookmarks' : 'list'} />}
              {log}
              {variant === 'stripe' ? <MessageStripe view={mine} /> : null}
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
