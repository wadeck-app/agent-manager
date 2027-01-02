import { ScrollbarCorner } from '#dsl-forks/ScrollbarCorner.js';
import { useLogMarkPrefs } from '../log/filters/useLogMarkPrefs.js';
import { NarrowState, narrowStateOf } from './NarrowState.js';
import { useMyMessages } from './myMessagesStore.js';
import { ScrollbarReadyMarks } from './ScrollbarReadyMarks.js';

/** The marks of the log over the scrollbar of the log, or the state that replaces them. Mounted by the log, over the scrollbar of its scroll area. */
export function ScrollbarMarks({ sessionId }: { sessionId: string }) {
  const view = useMyMessages(sessionId);
  const { prefs } = useLogMarkPrefs();
  const state = narrowStateOf(view, (kind) => prefs[kind].show);
  if (state !== undefined) {
    return (
      <ScrollbarCorner>
        <NarrowState state={state} label="Marks of the log" />
      </ScrollbarCorner>
    );
  }
  return <ScrollbarReadyMarks view={view} />;
}
