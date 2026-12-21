import { ScrollbarCorner } from '@/dsl-forks/ScrollbarCorner.js';
import { NarrowState, narrowStateOf } from './NarrowState.js';
import { useMyMessagesVariant } from './MyMessagesContext.js';
import { useMyMessages } from './myMessagesStore.js';
import { ScrollbarReadyMarks } from './ScrollbarReadyMarks.js';

/** The marks of the variant `scrollbar`: nothing for another variant. Mounted by the log, over the scrollbar of its scroll area. */
export function ScrollbarMarks({ sessionId }: { sessionId: string }) {
  const variant = useMyMessagesVariant();
  const view = useMyMessages(sessionId);
  if (variant !== 'scrollbar') {
    return null;
  }
  const state = narrowStateOf(view);
  if (state !== undefined) {
    return (
      <ScrollbarCorner>
        <NarrowState state={state} label="Marks of your messages" />
      </ScrollbarCorner>
    );
  }
  return <ScrollbarReadyMarks view={view} />;
}
