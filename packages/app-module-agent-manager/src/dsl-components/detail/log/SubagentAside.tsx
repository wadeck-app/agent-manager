import { Banner, Divider, HorizontalStack, Icon, IconButton, ScrollArea, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { AUTO_ML_FROM_PX, type BackgroundTasksState, recentChipLabel, recentChipRows, recentChipTooltip, useMediaQuery, useMinWidth, useNow, type AgentRow } from '../deps.js';
import { PermissionsPanel } from '../permissions/PermissionsPanel.js';
import type { SessionGrantsFeed } from '../permissions/useSessionGrants.js';
import { BackgroundTasks, backgroundLabel } from './BackgroundTasks.js';
import { CountChips } from './CountChips.js';
import { RailCountButton } from './RailCountButton.js';
import { RailTabButton } from './RailTabButton.js';
import { countNeedingEye, STATUS_LOOK } from './subagentModel.js';
import { SubagentStatusIcon } from './SubagentStatusIcon.js';
import { SubagentsTitle } from './SubagentsTitle.js';
import { SubagentsView, type SubagentsViewProps } from './SubagentsView.js';
import type { LocatePhase } from './useLocateCall.js';

const COLLAPSED_ASIDE = 'flex min-h-0 w-am-hit shrink-0 flex-col items-center gap-2 border-l border-border py-1';

/** The two tabs of the right rail. */
export type RailTab = 'subagents' | 'permissions';

export interface SubagentAsideProps extends SubagentsViewProps {
  /** The session of the log: the Permissions tab lists its bypasses. */
  session: AgentRow;
  /** The bypasses of the session and of its project (read by the log, so the badge shows while the tab is closed). */
  grants: SessionGrantsFeed;
  tab: RailTab;
  onTab: (tab: RailTab) => void;
  collapsed: boolean;
  onCollapsed: (collapsed: boolean) => void;
  /** The background tasks not seen finished (absent: the panel does not read them). */
  background?: BackgroundTasksState;
  /** Set when the saved settings of the panel could not be read or saved: shown, with a way to dismiss it. */
  problem: string;
  onDismissProblem: () => void;
}


/** Under this width (the one where the text scale `auto` steps up from M) the open panel is narrower, so the log keeps its room: one constant for both. */
export const ASIDE_WIDE_MIN_PX = AUTO_ML_FROM_PX;
const ASIDE_WIDTH = { wide: 'w-am-aside', narrow: 'w-64' } as const;

/** What the log is doing for the selected sub-agent, in words (the rail has no room for the row that says it). */
function phaseWords(phase: LocatePhase): string {
  switch (phase) {
    case 'searching':
      return 'looking for its call';
    case 'found':
      return 'showing its call';
    case 'missing':
      return 'call not found';
    case 'error':
      return 'search failed';
    case 'idle':
      return 'selected';
  }
}

/**
 * The right rail of the detail: the sub-agents and the permissions (the bypasses of the session). Open: a column beside the log (narrower under ASIDE_WIDE_MIN_PX)
 * with the title and counts of the tab shown, the two tab buttons, a button that collapses it, then the tab. Collapsed: a slim rail that keeps the total, the
 * counts of the sub-agents that are active, failed or of unknown status, the state of the selected one and the Permissions button with its badge, so the panel is
 * never invisible, and a button that opens it. The choice is remembered by the caller.
 */
export function SubagentAside({ collapsed, onCollapsed, problem, onDismissProblem, session, grants, tab, onTab, background, ...view }: SubagentAsideProps) {
  // The chips say what needs the eye now: a failed or idle one older than the kept age is folded in the Summary and no longer counted here (the total stays).
  const now = useNow(15_000);
  const counts = countNeedingEye(view.items, now, view.keep);
  const wide = useMinWidth(ASIDE_WIDE_MIN_PX);
  // On a phone the open rail floats over the log (it would leave the log a sliver beside it).
  const phone = useMediaQuery('(max-width: 599px)');
  const total = `${counts.total} sub-agent${counts.total === 1 ? '' : 's'}`;
  const bypasses = grants.view?.active;
  const permissionsLabel = bypasses === undefined ? 'Permissions' : `Permissions: ${bypasses} active bypass${bypasses === 1 ? '' : 'es'}`;
  // The region is named after the tab it shows.
  const ariaLabel = tab === 'permissions' ? 'Permissions' : 'Sub-agents';
  const backgroundCount = background?.status === 'ready' ? background.tasks.length : 0;
  const blocks = session.guardrailBlocks;
  const blockedLabel = recentChipLabel(blocks);
  const openPermissions = (): void => {
    onTab('permissions');
    onCollapsed(false);
  };
  const openSubagents = (): void => {
    onTab('subagents');
    onCollapsed(false);
  };
  if (collapsed) {
    const selected = view.selectedId === undefined ? undefined : view.items.find((item) => item.dto.agentId === view.selectedId);
    const selectedName = selected === undefined ? '' : `Selected: ${selected.title}, ${STATUS_LOOK[selected.status].label.toLowerCase()}, ${phaseWords(view.phase)}`;
    return (
      // Left on purpose (the shell of the rail, see the report): the landmark `aside`, its width and its border have no dsl-ui form.
      <aside aria-label={ariaLabel} className={COLLAPSED_ASIDE}>
        <IconButton aria-label={tab === 'permissions' ? `Show the permissions panel (${permissionsLabel})` : `Show the sub-agents panel (${total})`} aria-expanded={false} onClick={() => onCollapsed(false)} icon="arrow-left" />
        <Tooltip content={total} side="left" describe={false}>
          {/* Left on purpose: an image holding the icon with its number BELOW it (one accessible name); no dsl-ui component draws a count under an icon. */}
          <span role="img" aria-label={total} className="flex flex-col items-center gap-1 text-xs text-muted">
            <Icon name="bot" tone="muted" />
            <span aria-hidden="true" className="tabular-nums text-content">
              {counts.total}
            </span>
          </span>
        </Tooltip>
        <CountChips counts={counts} vertical />
        {backgroundCount > 0 ? (
          <RailCountButton label={`${backgroundLabel(backgroundCount)}. Open the sub-agents panel`} count={backgroundCount} icon="clock" tip={backgroundLabel(backgroundCount)} onClick={openSubagents} dataAttr="data-rail-background" />
        ) : null}
        {selected !== undefined ? (
          <Tooltip content={selectedName} side="left" describe={false}>
            {/* Left on purpose: the ring that marks the selected sub-agent around its status icon. */}
            <span role="img" aria-label={selectedName} className="inline-flex rounded-full border-2 border-primary p-0.5">
              <SubagentStatusIcon status={selected.status} />
            </span>
          </Tooltip>
        ) : null}
        {blocks !== undefined && blockedLabel !== '' ? (
          <RailCountButton
            label={`${blockedLabel} in the last 30 min. Open the Permissions tab`}
            count={blocks.recent.total}
            icon="shield-alert"
            tone="warning"
            tip={recentChipTooltip(blocks)}
            rows={recentChipRows(blocks)}
            onClick={openPermissions}
            dataAttr="data-rail-blocked"
          />
        ) : null}
        <RailCountButton label={permissionsLabel} count={bypasses} icon="shield-check" tip={permissionsLabel} onClick={openPermissions} dataAttr="data-rail-permissions" />
        {problem !== '' ? (
          <Tooltip content={problem} side="left" describe={false}>
            <Icon name="triangle-alert" tone="warning" label={problem} />
          </Tooltip>
        ) : null}
      </aside>
    );
  }
  return (
    // Left on purpose (the shell of the rail, see the report): the landmark `aside`, its three widths, its border and the floating phone layout have no dsl-ui form.
    <aside aria-label={ariaLabel} className={`flex min-h-0 shrink-0 flex-col border-l border-border ${phone ? 'absolute inset-y-0 right-0 z-10 w-[min(20rem,92%)] bg-surface shadow-lg' : wide ? ASIDE_WIDTH.wide : ASIDE_WIDTH.narrow}`}>
      <HorizontalStack justify="justify-between" align="items-center" gap="gap-1" paddingX="sm" itemSizes={['flex', 'auto', 'auto']}>
        {/* Left on purpose: a heading element, no dsl-ui component draws one around an icon and chips. */}
        <h3>
          {tab === 'subagents' ? (
            <SubagentsTitle counts={counts} icon={false} />
          ) : (
            <HorizontalStack as="span" gap="gap-2" align="items-center">
              <Icon name="shield-check" tone="muted" />
              <Text text="Permissions" size="xs" weight="medium" />
            </HorizontalStack>
          )}
        </h3>
        <HorizontalStack role="group" ariaLabel="Panel tabs" gap="gap-0">
          <RailTabButton active={tab === 'subagents'} label={`Sub-agents tab: ${total}`} icon="bot" onClick={() => onTab('subagents')} />
          {/* The badge is read after the label ("..., 2"): with bypasses the label does not repeat the number. */}
          <RailTabButton active={tab === 'permissions'} label={bypasses === undefined || bypasses === 0 ? permissionsLabel : 'Permissions: active bypasses'} icon="shield-check" badge={bypasses} onClick={() => onTab('permissions')} />
        </HorizontalStack>
        <IconButton aria-label={tab === 'permissions' ? 'Collapse the permissions panel' : 'Collapse the sub-agents panel'} aria-expanded onClick={() => onCollapsed(true)} icon="arrow-right" />
      </HorizontalStack>
      <Divider />
      {problem !== '' ? (
        <VerticalStack padding="sm">
          <Banner variant="warning" announce="alert" action={<IconButton size="icon-xs" aria-label="Dismiss the note about the panel settings" onClick={onDismissProblem} icon="x" />}>
            {problem}
          </Banner>
        </VerticalStack>
      ) : null}
      <ScrollArea fill>
        {tab === 'permissions' ? (
          <PermissionsPanel session={session} feed={grants} />
        ) : (
          <>
            {view.items.length === 0 ? (
              <VerticalStack paddingX="md" paddingY="md">
                <Text text={view.note === '' ? 'This session has no sub-agents.' : view.note} size="xs" tone="muted" />
              </VerticalStack>
            ) : (
              <SubagentsView {...view} />
            )}
            {background === undefined ? null : <BackgroundTasks state={background} />}
          </>
        )}
      </ScrollArea>
    </aside>
  );
}
