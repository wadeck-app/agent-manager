import type { ReplyMessageDto } from '../deps.js';
import type { PendingMessage } from '../pending.js';
import { RowFrame } from './frame/frames.js';
import type { Row } from './rows/grouping.js';
import { pendingSlots } from './send/placePending.js';
import { describePending, type OpenContext, type RowModel } from './rows/rowModel.js';
import { LogRowListWrapper } from '#dsl-forks/detail/log/LogRowListWrappers.js';
import { LogRowWrapper } from '#dsl-forks/detail/log/LogRowWrapper.js';
import { VerticalStack } from '@wadeck-app/dsl-ui';

interface LogRowListProps {
  rows: readonly Row[];
  /** One model per row, in the order of `rows`. */
  models: readonly RowModel[];
  pending: readonly PendingMessage[];
  open: ReadonlySet<string>;
  onToggle: (key: string) => void;
  context: OpenContext;
  now: number;
  delivery: ReadonlyMap<string, ReplyMessageDto>;
  /** The rows to highlight (the call that started the selected sub-agent, the anchor message). */
  hot: ReadonlySet<string>;
  focusRowKey: string | undefined;
  focusPulse: number;
  locatePulse: number;
  gap: string;
  /** Absent: the rows have no Thread action. */
  onThread: ((anchor: { uuid: string; text: string }) => void) | undefined;
}

/** What makes a row redraw: the entries it shows, whether they are open, and the delivery state of a web reply. */
function signatureOf(row: Row, open: ReadonlySet<string>, delivery: ReadonlyMap<string, ReplyMessageDto>): unknown {
  if (row.type === 'group') {
    return [...row.calls, ...row.calls.map((call) => open.has(call.key))];
  }
  if (row.type === 'system' || row.type === 'compaction') {
    return [...row.entries, ...row.entries.map((entry) => open.has(entry.key))];
  }
  return row.entry.kind === 'user-prompt' && row.entry.webReply !== undefined ? [row.entry, delivery.get(row.entry.webReply.messageId)] : row.entry;
}

/** The rows of the log with the messages sent from here that are still waiting for their echo, each placed by the time it was sent. */
export function LogRowList({ rows, models, pending, open, onToggle, context, now, delivery, hot, focusRowKey, focusPulse, locatePulse, gap, onThread }: LogRowListProps) {
  const slots = pendingSlots(rows, pending);
  const pendingAt = (slot: number) =>
    (slots.get(slot) ?? []).map((message) => (
      <VerticalStack key={`pending:${message.messageId}`} gap="gap-0" data-pending="true">
        <RowFrame model={describePending(message, now)} sig={[message, Math.floor(now / 30_000)]} open={true} onToggle={onToggle} context={context} now={now} highlighted={false} />
      </VerticalStack>
    ));
  return (
    <LogRowListWrapper gap={gap}>
      {rows.map((row, index) => [
        ...pendingAt(index),
        // A new key at each "shown" event restarts the pulse animation on the same row.
        <LogRowWrapper
          key={hot.has(row.key) ? `${row.key}:${locatePulse}:${focusPulse}` : row.key}
          rowKey={row.key}
          isHot={hot.has(row.key)}
          isFocusHot={row.key === focusRowKey && focusPulse > 0}
          locatePulse={locatePulse}
          focusPulse={focusPulse}
        >
          <RowFrame
            model={models[index]!}
            sig={signatureOf(row, open, delivery)}
            open={open.has(row.key)}
            onToggle={onToggle}
            context={context}
            now={now}
            highlighted={hot.has(row.key)}
            {...(onThread === undefined ? {} : { onThread })}
          />
        </LogRowWrapper>,
      ])}
      {pendingAt(rows.length)}
    </LogRowListWrapper>
  );
}
