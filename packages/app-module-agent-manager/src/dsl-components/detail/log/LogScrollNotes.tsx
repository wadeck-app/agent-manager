import { ButtonAction, HorizontalStack, Icon, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '../deps.js';
import { emptyLogText } from './rows/emptyLogText.js';
import type { LogState } from './logReducer.js';

interface LogScrollNotesProps {
  session: AgentRow;
  state: LogState;
  /** The log could not be read (the banner above says why). */
  failed: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  /** Messages sent from here still waiting for their echo: the log is not empty while there are some. */
  pendingCount: number;
  rowCount: number;
  hiddenTotal: number;
}

/** What the top of the log says besides the rows: the older entries button, the start of the transcript, loading, an empty log, entries all hidden by the filters. */
export function LogScrollNotes({ session, state, failed, loadingOlder, onLoadOlder, pendingCount, rowCount, hiddenTotal }: LogScrollNotesProps) {
  return (
    <VerticalStack gap="gap-2">
      {state.olderCursor !== null ? (
        <HorizontalStack align="items-center" justify="justify-center">
          <ButtonAction variant="secondary" size="sm" loading={loadingOlder} icon="chevron-up" label={loadingOlder ? 'Loading older entries' : 'Load older entries'} onClick={onLoadOlder} />
        </HorizontalStack>
      ) : state.loaded && state.entries.length > 0 ? (
        <HorizontalStack justify="justify-center">
          <Text text="Start of the transcript" tone="muted" size="sm" />
        </HorizontalStack>
      ) : null}
      {!state.loaded && !failed ? (
        <HorizontalStack gap="gap-2" align="items-center" justify="justify-center" padding="lg" role="status">
          <Icon name="loader-circle" spin label={undefined} />
          <Text text="Loading the log" tone="muted" size="sm" />
        </HorizontalStack>
      ) : null}
      {state.loaded && state.entries.length === 0 && pendingCount === 0 ? <VerticalStack padding="lg" align="items-center"><Text text={emptyLogText(session, state.note)} tone="muted" size="sm" /></VerticalStack> : null}
      {state.loaded && rowCount === 0 && state.entries.length > 0 && hiddenTotal > 0 && pendingCount === 0 ? (
        <VerticalStack padding="lg" align="items-center"><Text text={`Every loaded entry is hidden by the filters (${hiddenTotal} hidden).`} tone="muted" size="sm" /></VerticalStack>
      ) : null}
    </VerticalStack>
  );
}
