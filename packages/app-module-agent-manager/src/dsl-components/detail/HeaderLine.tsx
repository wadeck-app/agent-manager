import { CopyButton } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import { Folder, GitBranch, TriangleAlert } from 'lucide-react';
import type { AgentRow, SessionStatusDto } from './deps.js';
import { Tooltip } from './deps.js';
import { shortenPath } from '../logic/shortenPath.js';
import { STATE_MEANING } from '../logic/states.js';
import { describeTimeInState, timeInState } from '../logic/time.js';
import { Chip } from '../ui/Chip.js';
import { STATE_LOOK, STATE_VARIANT } from '../ui/stateLook.js';
import { StatusIcon } from '../ui/StatusIcon.js';
import { BypassChips } from './status/BypassChips.js';
import { CHIP } from './status/chipStyle.js';
import { ContextMeter } from './status/ContextMeter.js';
import { DurationChip } from './status/DurationChip.js';
import { formatSpan, formatTokens } from './status/format.js';
import { HarnessChip } from './status/HarnessChip.js';
import { harnessChip } from './status/harness.js';
import { ModelChip } from './status/ModelChip.js';
import { RoleChip } from './status/RoleChip.js';
import { SessionIdChip } from './status/SessionIdChip.js';
import { TokenCounts } from './status/TokenCounts.js';
import { hiddenSummary, LINE_PRIORITY, usableEntries, type HiddenEntry } from './status/lineFit.js';
import { useItemFit } from './status/useItemFit.js';
import { TIP_FIT } from '../ui/tipWrap.js';

/** One droppable item of the line: what it draws, and the facts (label and value) the "+N" tooltip lists when it does not fit. An entry without a value is not listed. */
type Droppable = { key: string; node: ReactNode; entries: HiddenEntry[] };

/** The second row of chips: as wide as the header, after the actions in the wrapping row of the header (order-last). */
const SECOND_ROW = 'order-last flex basis-full flex-nowrap items-center gap-x-2 overflow-x-clip whitespace-nowrap';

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
  droppable.push({
    key: 'folder',
    entries: [
      { label: 'folder', value: session.cwd },
      { label: 'branch', value: status.gitBranch ?? '' },
    ],
    node: (
      <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted">
        <Folder aria-hidden="true" className="h-am-icon-sm w-am-icon-sm shrink-0" />
        <Tooltip className={TIP_FIT} content={session.cwd} describe={false}>
          <span data-tip-fit="" className="truncate">
            {shortenPath(session.cwd, PATH_CHARS)}
          </span>
        </Tooltip>
        {status.gitBranch === undefined ? null : (
          <Tooltip content={`Git branch ${status.gitBranch}`} describe={false}>
            <span className="inline-flex shrink-0 items-center gap-0.5 text-content">
              <GitBranch aria-hidden="true" className="h-am-icon-sm w-am-icon-sm" />
              <span className="sr-only">branch </span>
              {status.gitBranch}
            </span>
          </Tooltip>
        )}
        {status.gitBranchError === undefined ? null : (
          <Tooltip content={status.gitBranchError} describe={false}>
            <span role="alert" className="inline-flex shrink-0 items-center gap-0.5 text-warning-text">
              <TriangleAlert aria-hidden="true" className="h-am-icon-sm w-am-icon-sm" />
              Branch unknown: {status.gitBranchError}
            </span>
          </Tooltip>
        )}
        <CopyButton iconOnly text={status.gitBranch === undefined ? session.cwd : `${session.cwd}::${status.gitBranch}`} label={status.gitBranch === undefined ? 'Copy the working directory' : 'Copy the working directory and branch'} />
      </span>
    ),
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
        <span className="inline-flex items-center gap-2">
          {status.role === undefined ? null : <RoleChip role={status.role} />}
          <BypassChips bypasses={status.bypasses} error={status.bypassError} />
        </span>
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
          <span tabIndex={0} aria-label={`Process id ${session.pid}`} className="text-xs tabular-nums text-muted">
            pid {session.pid}
          </span>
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
        <span tabIndex={0} data-line-more="" aria-label={`${gone.length} more: ${goneEntries.map((entry) => `${entry.label} ${entry.value}`).join(', ')}`} className={`${CHIP} shrink-0 tabular-nums`}>
          +{gone.length}
        </span>
      </Tooltip>
    );
  return (
    <>
      <div ref={ref} data-header-line="" className={`flex min-w-[15rem] flex-1 flex-nowrap items-center gap-x-2 overflow-x-clip whitespace-nowrap ${tight ? '' : '[&>*]:shrink-0'}`}>
        <Tooltip className={TIP_FIT} content={session.displayName} describe={false}>
          <h2 data-tip-fit="" className={`max-w-[min(26ch,100%)] truncate text-base font-semibold text-content ${tight ? 'min-w-[8ch] shrink' : 'shrink-0'}`}>
            {session.displayName}
          </h2>
        </Tooltip>
        <Tooltip content={STATE_MEANING[session.state]}>
          <Chip variant={STATE_VARIANT[session.state]} icon={<StatusIcon state={session.state} sizeClass="h-am-icon-sm w-am-icon-sm" labelled={false} />}>
            {tight ? <span className="sr-only">{look.label}</span> : look.label}
          </Chip>
        </Tooltip>
        {since === '' ? null : (
          <Tooltip content={describeTimeInState(session.statusUpdatedAt, now)}>
            <span className="shrink-0 text-xs tabular-nums text-muted">{since}</span>
          </Tooltip>
        )}
        {shown.map((item) => (
          <span key={item.key} data-line-item={item.key} className="inline-flex shrink-0 items-center text-xs text-muted">
            {item.node}
          </span>
        ))}
        {onSecondRow.length === 0 ? moreChip : null}
      </div>
      {onSecondRow.length === 0 ? null : (
        // The chips that did not fit next to the actions: a second row as wide as the header, below it (order-last in the wrapping row of the header).
        <div data-header-second-line="" className={SECOND_ROW}>
          {onSecondRow.map((item) => (
            <span key={item.key} data-line-item={item.key} className="inline-flex shrink-0 items-center text-xs text-muted">
              {item.node}
            </span>
          ))}
          {moreChip}
        </div>
      )}
    </>
  );
}

/** "folder" becomes "Folder": the labels of the tooltip rows start with a capital, the aria label keeps the plain words. */
function rowLabel(label: string): string {
  return label.charAt(0).toUpperCase() + label.slice(1);
}
