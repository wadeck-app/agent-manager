import { ScrollbarCorner } from '@/dsl-forks/ScrollbarCorner.js';
import { NarrowState, narrowStateOf } from './NarrowState.js';
import { useMyMessages } from './myMessagesStore.js';
import { ScrollbarReadyMarks } from './ScrollbarReadyMarks.js';

/** The marks of your messages over the scrollbar of the log, or the state that replaces them. Mounted by the log, over the scrollbar of its scroll area. */
export function ScrollbarMarks({ sessionId }: { sessionId: string }) {
  const view = useMyMessages(sessionId);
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
