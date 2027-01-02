import { Banner, ButtonAction, HorizontalStack, IconButton, KeyValueList, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { describeTimeInState } from '../logic/time.js';
import { STATE_MEANING } from '../logic/states.js';
import { RemoteMark } from '../lists/row/RemoteMark.js';
import type { SessionRowDto } from '../shared.js';
import { StateChip } from '../ui/marks/StateChip.js';
import { RemoteReplyBox } from './RemoteReplyBox.js';
import { lastAnswerAge } from './remoteRows.js';

/** Why there is no log button: the verb that reads a remote transcript does not exist yet (phase 2b). */
export const REMOTE_LOG_REASON = 'The log of an agent of another machine is not available yet: it needs a command that machine has to allow first.';

/**
 * The right pane for an agent of another machine (AGENT-92): READ-ONLY, built from the last list answer of its machine (no log, no transcript, no request to the machine to open
 * it). Opening it writes nothing here and nothing there: no seen marker, no pin, no mark. The only write is the text reply of the box, a click of the user (PIN-gated route).
 */
export function RemoteDetail({ session, now, onBack, onSettled }: { session: SessionRowDto; now: number; onBack: () => void; onSettled: () => void }) {
  const info = session.remote;
  if (info === undefined) {
    throw new Error('RemoteDetail: the row is not an agent of another machine.');
  }
  const { row } = info;
  return (
    <VerticalStack fill gap="gap-3" padding="md" data-remote-detail={row.key} ariaLabel={`Agent ${row.name} of another machine`}>
      <HorizontalStack gap="gap-2" wrap align="items-center">
        <HorizontalStack as="div" data-back-button="">
          <IconButton icon="arrow-left" aria-label="Back to the list" onClick={onBack} />
        </HorizontalStack>
        <Text text={row.name} weight="semibold" />
        <StateChip state={row.state} />
        <RemoteMark session={session} label />
      </HorizontalStack>
      {row.stale ? (
        <Banner variant="warning">{`${row.peer} did not answer the last check: this is its last known state, and the agent may be gone.`}</Banner>
      ) : null}
      <KeyValueList
        ariaLabel={`What ${row.peer} said about ${row.agent}`}
        items={[
          { label: 'Machine', value: row.peer },
          { label: 'Folder', value: row.folder },
          { label: 'State', value: `${STATE_MEANING[row.state]}${row.state === 'needs-you' && row.waitingFor !== undefined ? ` (${row.waitingFor})` : ''}` },
          { label: 'In this state', value: row.statusUpdatedAt === undefined ? 'Not said by that machine' : describeTimeInState(row.statusUpdatedAt, now).replace('In this state for ', '') },
          { label: 'Running', value: row.alive ? (row.livenessProved ? (row.stale ? 'Yes at its last answer, proved on that machine' : 'Yes, proved on that machine') : `Yes, not proved${row.livenessDetail === undefined ? '' : `: ${row.livenessDetail}`}`) : 'No, the process is gone' },
          { label: 'Last answer', value: lastAnswerAge(session, now) === undefined ? `${row.peer} has not answered yet` : `${lastAnswerAge(session, now)} ago` },
        ]}
      />
      <Text
        text={`Read-only view built from the last list answer of ${row.peer}: nothing is read from its transcript. Pin, flags, groups, stop and hand over are not offered for the agents of other machines.`}
        tone="muted"
        size="sm"
      />
      <HorizontalStack gap="gap-2" wrap>
        <ButtonAction variant="secondary" size="sm" icon="scroll-text" label="Open the log" disabled disabledReason={REMOTE_LOG_REASON} onClick={() => undefined} />
      </HorizontalStack>
      <RemoteReplyBox key={row.key} row={row} onSettled={onSettled} />
    </VerticalStack>
  );
}
