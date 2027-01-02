import { CopyButton, HorizontalStack, Icon, Text, Tooltip } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import type { AgentRow, SessionStatusDto } from '../deps.js';
import { HeaderLineRow } from '#dsl-forks/HeaderLineRow.js';
import { HeaderSecondRow } from '#dsl-forks/HeaderSecondRow.js';
import { MoreChipDisplay } from '#dsl-forks/MoreChipDisplay.js';
import { shortenPath } from '#dsl-components/logic/forms/shortenPath.js';
import { STATE_MEANING } from '#dsl-components/logic/states.js';
import { describeTimeInState, timeInState } from '#dsl-components/logic/time.js';
import { Chip } from '#dsl-components/ui/marks/Chip.js';
import { STATE_LOOK, STATE_VARIANT } from '#dsl-components/ui/marks/stateLook.js';
import { StatusIcon } from '#dsl-components/ui/marks/StatusIcon.js';
import { BypassChips } from '../status/chips/BypassChips.js';
import { ContextMeter } from '../status/chips/ContextMeter.js';
import { DurationChip } from '../status/chips/DurationChip.js';
import { formatSpan, formatTokens } from '../status/model/format.js';
import { HarnessChip } from '../status/chips/HarnessChip.js';
import { harnessChip } from '../status/model/harness.js';
import { ModelChip } from '../status/chips/ModelChip.js';
import { RoleChip } from '../status/chips/RoleChip.js';
import { SessionIdChip } from '../status/chips/SessionIdChip.js';
import { TokenCounts } from '../status/chips/TokenCounts.js';
import { hiddenSummary, LINE_PRIORITY, usableEntries, type HiddenEntry } from '../status/model/lineFit.js';
import { useItemFit } from '../status/model/useItemFit.js';

/** One droppable item of the line: what it draws, and the facts (label and value) the "+N" tooltip lists when it does not fit. An entry without a value is not listed. */
type Droppable = { key: string; node: ReactNode; entries: HiddenEntry[] };

/** The characters of the folder path shown on the line (the middle is dots, the full path is the tooltip). */
const PATH_CHARS = 26;

/**
 * The whole identity and status of the open agent on ONE line: name, state, time in state, then the chips in the priority of LINE_PRIORITY (folder with its
 * branch, context, model, role and bypasses, program, tokens, duration, session id, pid). Each chip is measured on the real row
 * (useItemFit): the ones that fit stay, the others are listed with their value in the tooltip of a "+N" chip (the name keeps up to 26 characters before anything leaves);
 * only when even the bare line does not fit does the name shrink and the state become an icon. A field that is not available is not drawn; a branch error or a broken bypass file stays visible as a warning. The actions are the caller's, at
 * the right of this line.
 */
export function HeaderLine({ session, status, now }: { session: AgentRow; status: SessionStatusDto; now: number }) {
  const look = STATE_LOOK[session.state];
  const since = timeInState(session.statusUpdatedAt, now);
  const droppable: Droppable[] = [];
  const folderContent = (
    <HorizontalStack as="span" gap="gap-1" align="items-center">
      <Icon name="folder" size="sm" tone="muted" />
      <Tooltip content={session.cwd} describe={false}>
        <Text text={shortenPath(session.cwd, PATH_CHARS)} size="xs" tone="muted" truncate maxWidth="2xs" />
      </Tooltip>
      {status.gitBranch === undefined ? null : (
        <Tooltip content={`Git branch ${status.gitBranch}`} describe={false}>
          <HorizontalStack as="span" gap="gap-0.5" align="items-center">
            <Icon name="git-branch" size="sm" />
            <Text text="branch " visuallyHidden />
            <Text text={status.gitBranch} size="xs" />
          </HorizontalStack>
        </Tooltip>
      )}
      {status.gitBranchError === undefined ? null : (
        <Tooltip content={status.gitBranchError} describe={false}>
          <HorizontalStack as="span" gap="gap-0.5" align="items-center">
            <Icon name="triangle-alert" size="sm" tone="warning" />
            <Text text={`Branch unknown: ${status.gitBranchError}`} size="xs" tone="warning" live="assertive" />
          </HorizontalStack>
        </Tooltip>
      )}
      <CopyButton iconOnly text={status.gitBranch === undefined ? session.cwd : `${session.cwd}::${status.gitBranch}`} label={status.gitBranch === undefined ? 'Copy the working directory' : 'Copy the working directory and branch'} />
    </HorizontalStack>
  );
  droppable.push({
    key: 'folder',
    entries: [
      { label: 'folder', value: session.cwd },
      { label: 'branch', value: status.gitBranch ?? '' },
    ],
    node: folderContent,
  });
  if (status.contextUsedPct !== undefined) {
    droppable.push({ key: 'context', node: <ContextMeter context={status.contextUsedPct} />, entries: [{ label: 'context', value: `${status.contextUsedPct.value}% of the way to auto-compact` }] });
  }
  if (status.model !== undefined) {
    droppable.push({ key: 'model', node: <ModelChip model={status.model} previous={status.previousModels} />, entries: [{ label: 'model', value: status.model.displayName }] });
  }
  if (status.role !== undefined || (status.bypasses?.length ?? 0) > 0 || status.bypassError !== undefined) {
    droppable.push({
      key: 'role',
      node: (
        <HorizontalStack as="span" gap="gap-2" align="items-center">
          {status.role === undefined ? null : <RoleChip role={status.role} />}
          <BypassChips bypasses={status.bypasses} error={status.bypassError} />
        </HorizontalStack>
      ),
      entries: [
        { label: 'role', value: status.role ?? '' },
        { label: 'bypass', value: (status.bypasses?.length ?? 0) > 0 ? `${status.bypasses?.length} active` : '' },
        { label: 'bypass file', value: status.bypassError ?? '' },
      ],
    });
  }
  if (session.harness !== undefined) {
    droppable.push({ key: 'harness', node: <HarnessChip harness={session.harness} />, entries: [{ label: 'program', value: harnessChip(session.harness).full }] });
  }
  if (status.tokensIn !== undefined || status.tokensOut !== undefined) {
    const text = [status.tokensIn === undefined ? undefined : `${formatTokens(status.tokensIn)} in`, status.tokensOut === undefined ? undefined : `${formatTokens(status.tokensOut)} out`].filter((part) => part !== undefined).join(' / ');
    droppable.push({ key: 'tokens', node: <TokenCounts tokensIn={status.tokensIn} tokensOut={status.tokensOut} cost={status.cost} />, entries: [{ label: 'tokens', value: text }] });
  }
  if (status.durationMs !== undefined) {
    droppable.push({ key: 'duration', node: <DurationChip durationMs={status.durationMs} />, entries: [{ label: 'running for', value: formatSpan(status.durationMs) }] });
  }
  droppable.push({ key: 'session', node: <SessionIdChip sessionId={session.sessionId} name={session.displayName} />, entries: [{ label: 'session', value: session.sessionId }] });
  if (session.pid > 0) {
    droppable.push({ key: 'pid', node: (
        <Tooltip rows={[{ label: 'Process id', value: String(session.pid) }, { label: 'Process', value: 'The Claude Code process of this session, as the registry lists it' }]} maxWidth="sm">
          <Text text={`pid ${session.pid}`} size="xs" tone="muted" tabular focusable />
        </Tooltip>
      ), entries: [{ label: 'pid', value: String(session.pid) }] });
  }
  // Measured on the real row: every chip that fits stays, in the priority of LINE_PRIORITY (a wide one that does not fit never takes the narrow ones with it).
  // `tight` is true when even the bare line (name, state, age) does not fit: the name may then shrink and the state is an icon (the words are the tooltip).
  const { ref, shown: shownKeys, second: secondKeys, tight } = useItemFit(
    droppable.map((item) => item.key),
    LINE_PRIORITY,
    droppable.map((item) => `${item.key}:${hiddenSummary(item.entries)}`).join('\n'),
  );
  const shown = droppable.filter((item) => shownKeys.has(item.key));
  const onSecondRow = droppable.filter((item) => secondKeys.has(item.key));
  const gone = droppable.filter((item) => !shownKeys.has(item.key) && !secondKeys.has(item.key));
  const goneEntries = gone.flatMap((item) => usableEntries(item.entries));
  const moreChip =
    gone.length === 0 ? null : (
      <Tooltip rows={goneEntries.map((entry) => ({ label: rowLabel(entry.label), value: entry.value }))} maxWidth="sm" describe={false}>
        <MoreChipDisplay ariaLabel={`${gone.length} more: ${goneEntries.map((entry) => `${entry.label} ${entry.value}`).join(', ')}`}>
          +{gone.length}
        </MoreChipDisplay>
      </Tooltip>
    );
  const items = (list: Droppable[]) =>
    list.map((item) => (
      <HorizontalStack as="span" key={item.key} data-line-item={item.key} gap="gap-0" align="items-center">
        {item.node}
      </HorizontalStack>
    ));
  return (
    <>
      <HeaderLineRow innerRef={ref} tight={tight}>
        <Tooltip content={session.displayName} describe={false}>
          <Text text={session.displayName} heading={2} size="base" weight="semibold" truncate maxWidth={tight ? '4xs' : '2xs'} />
        </Tooltip>
        <Tooltip content={STATE_MEANING[session.state]}>
          <Chip variant={STATE_VARIANT[session.state]} icon={<StatusIcon state={session.state} size="sm" labelled={false} />}>
            {tight ? <Text text={look.label} visuallyHidden /> : look.label}
          </Chip>
        </Tooltip>
        {since === '' ? null : (
          <Tooltip content={describeTimeInState(session.statusUpdatedAt, now)}>
            <Text text={since} size="xs" tone="muted" tabular />
          </Tooltip>
        )}
        {items(shown)}
        {onSecondRow.length === 0 ? moreChip : null}
      </HeaderLineRow>
      {onSecondRow.length === 0 ? null : (
        // The chips that did not fit next to the actions: a second row as wide as the header, below it (order-last in the wrapping row of the header).
        <HeaderSecondRow>
          {items(onSecondRow)}
          {moreChip}
        </HeaderSecondRow>
      )}
    </>
  );
}

/** "folder" becomes "Folder": the labels of the tooltip rows start with a capital, the aria label keeps the plain words. */
function rowLabel(label: string): string {
  return label.charAt(0).toUpperCase() + label.slice(1);
}
