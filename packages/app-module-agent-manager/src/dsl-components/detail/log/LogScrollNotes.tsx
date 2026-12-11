import { ButtonAction } from '@wadeck-app/dsl-ui';
import { ChevronUp, LoaderCircle } from 'lucide-react';
import type { AgentRow } from '../deps.js';
import { emptyLogText } from './emptyLogText.js';
import type { LogState } from './logReducer.js';
import { LOG_ICON, LOG_META } from './sizes.js';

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
    <>
      {state.olderCursor !== null ? (
        <span className="mb-2 flex shrink-0 justify-center">
          <ButtonAction variant="secondary" size="sm" loading={loadingOlder} icon={<ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />} label={loadingOlder ? 'Loading older entries' : 'Load older entries'} onClick={onLoadOlder} />
        </span>
      ) : state.loaded && state.entries.length > 0 ? (
        <p className={`mb-2 text-center ${LOG_META} text-muted`}>Start of the transcript</p>
      ) : null}
      {!state.loaded && !failed ? (
        <p className={`flex items-center justify-center gap-2 py-8 ${LOG_META} text-muted`} role="status">
          <LoaderCircle aria-hidden="true" className={`${LOG_ICON} animate-spin motion-reduce:animate-none`} />
          Loading the log
        </p>
      ) : null}
      {state.loaded && state.entries.length === 0 && pendingCount === 0 ? <p className="py-8 text-center text-sm text-muted">{emptyLogText(session, state.note)}</p> : null}
      {state.loaded && rowCount === 0 && state.entries.length > 0 && hiddenTotal > 0 && pendingCount === 0 ? (
        <p className={`py-8 text-center ${LOG_META} text-muted`}>Every loaded entry is hidden by the filters ({hiddenTotal} hidden).</p>
      ) : null}
    </>
  );
}
