import { Fragment, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import type { AgentRow } from '#dsl-components/data/types.js';
import { customSections, UNGROUPED_ID, type DropContext } from '#dsl-components/logic/list/customMode.js';
import { HOVER_ROW, herdrTint, stateRing, stateTint } from '#dsl-components/logic/list/herdrRow.js';
import { STATE_TINT_UNDERLAY } from '#commons/herdrRowClasses.js';
import { isTypingTarget } from '#dsl-components/logic/urls/nav.js';
import { agentId } from '#dsl-components/logic/states.js';
import { tabbableId, useListKeys } from '#dsl-components/ui/hooks.js';
import { BODY_LOOK } from '#dsl-components/ui/marks/groupLook.js';
import type { ListProps } from '../common.js';
import { CustomGroupBlock } from '../custom/CustomGroupBlock.js';
import { DropBar } from '#dsl-forks/DropBar.js';
import { EmptyNote } from '../EmptyNote.js';
import { GroupConfigPanel } from '../custom/GroupConfigPanel.js';
import { GroupDialog } from '../custom/GroupDialog.js';
import { HerdrRowBody } from '../row/HerdrRowBody.js';
import { ListScroll } from './ListScroll.js';
import { MoveToGroupDialog } from '../custom/MoveToGroupDialog.js';
import { OptionShell } from '../row/OptionShell.js';
import { useRowLook } from '../row/RowLookContext.js';
import { useRowMenu } from '../rowactions/useRowMenu.js';
import { SubagentRows } from '../subagents/SubagentRows.js';
import { useCustomDnd } from '../custom/useCustomDnd.js';
import { moveMemberByKey, reorderHeaderByKey, useRefocus } from '../custom/useGroupKeys.js';
import { Banner, Text, VerticalStack } from '@wadeck-app/dsl-ui';

type Anchor = { x: number; y: number };

/**
 * The Custom mode: ALL the live agents inside the user's custom groups (the ones no group claims in a last "Ungrouped" bucket), as the Herdr panel shows them.
 * Rows are the Herdr rows; each group has its own
 * order, header color and body color (the folder-cog button). Drag and drop, M (the Move dialog) and Alt+Up / Alt+Down arrange the agents and the groups;
 * a right-click (or the kebab button) flags an agent or marks it unread. Nothing is created for you: with no group the list says to use New group.
 */
export function CustomList({ sessions: shown, selectedId, onSelect, now, query, searching, options, groups, marks, rowActions }: ListProps) {
  const rowLook = useRowLook();
  // The view option "Show sub-agents under each agent": off, no row has a chevron, children or expansion state (the count chip stays).
  const showSubagents = options.subagents.show;
  const sections = useMemo(() => customSections(shown, groups?.groups ?? []), [shown, groups]);
  const rowsById = useMemo(() => new Map(sections.flatMap((section) => section.sessions).map((row) => [agentId(row), row])), [sections]);
  const hasGroups = (groups?.groups.length ?? 0) > 0;
  const context = useMemo<DropContext>(
    () => ({ groups: sections.flatMap((section) => (section.group === null ? [] : [{ id: section.group.id, sort: section.group.sort }])), membersOf: (id) => (sections.find((section) => section.id === (id ?? UNGROUPED_ID))?.sessions ?? []).map(agentId) }),
    [sections],
  );
  const dnd = useCustomDnd(groups, context);
  const [moving, setMoving] = useState<string | undefined>(undefined);
  const [dialogFor, setDialogFor] = useState<string | undefined>(undefined);
  const [config, setConfig] = useState<{ id: string; anchor: Anchor } | undefined>(undefined);
  // The "..." menu of every row, also opened by a right-click or the context-menu key (see OptionShell): move, flag, unread, pin, mark seen.
  const rowMenu = useRowMenu({ marks, rowActions, onMove: groups === undefined ? undefined : setMoving });
  const refocus = useRefocus();
  // Sections the user opened or closed on this page (the server's collapsed flag decides otherwise; Ungrouped is local).
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  // Agents whose sub-agents the user opened (closed by default: the Custom list is about the agents).
  const [openAgents, setOpenAgents] = useState<Record<string, boolean>>({});
  const isOpen = (id: string): boolean => {
    const section = sections.find((candidate) => candidate.id === id);
    return searching || (overrides[id] ?? (section?.group === null || section === undefined ? true : !section.group.collapsed));
  };
  const toggle = (id: string, open: boolean): void => {
    setOverrides((current) => ({ ...current, [id]: open }));
    const section = sections.find((candidate) => candidate.id === id);
    if (section?.group != null) {
      groups?.update(id, { collapsed: !open });
    }
  };
  // The group of the selected agent opens (a selection by URL or by search must be visible), once per selection.
  useEffect(() => {
    const owner = sections.find((section) => section.sessions.some((row) => agentId(row) === selectedId));
    if (owner !== undefined) {
      setOverrides((current) => (current[owner.id] === undefined ? { ...current, [owner.id]: true } : current));
    }
  }, [selectedId, sections]);
  // Folded groups and (while searching) empty ones are not in the tab order; the Ungrouped bucket only shows when it holds something or a drag may drop there.
  const visibleSections = sections.filter((section) => (searching ? section.sessions.length > 0 : section.id !== UNGROUPED_ID || section.sessions.length > 0 || dnd.dragging?.kind === 'agent'));
  const visibleIds = visibleSections.flatMap((section) => (isOpen(section.id) ? section.sessions.map(agentId) : []));
  const tabbable = tabbableId(visibleIds, selectedId);
  const listKeys = useListKeys({ onSelect });

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const rowElement = (event.target as HTMLElement).closest<HTMLElement>('[data-session-id]');
    const id = rowElement?.dataset['sessionId'];
    const session = id === undefined ? undefined : rowsById.get(id);
    if (groups !== undefined && !isTypingTarget(event.target) && !event.ctrlKey && !event.metaKey) {
      if (!event.altKey && event.key === 'm' && session !== undefined && id !== undefined) {
        event.preventDefault();
        setMoving(id);
        return;
      }
      if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        const step = event.key === 'ArrowUp' ? -1 : 1;
        if (reorderHeaderByKey(event, step, groups, refocus)) {
          return;
        }
        const section = session === undefined ? undefined : sections.find((candidate) => candidate.group !== null && candidate.id === session.customGroupId);
        if (id !== undefined && section?.group != null) {
          event.preventDefault();
          if (section.sort !== 'manual') {
            dnd.notify(`This group is ordered ${section.sort === 'urgency' ? 'by urgency' : section.sort === 'name' ? 'by name' : 'by latest change'}: set its order to Manual in the group settings to move agents by hand.`);
            return;
          }
          moveMemberByKey(groups, refocus, id, section.id, section.sessions.map(agentId), step);
          return;
        }
      }
    }
    listKeys(event);
  };

  const renderRow = (session: AgentRow, groupId: string | null, bodyClass: string) => {
    const id = agentId(session);
    const selected = id === selectedId;
    const tint = herdrTint(session.state, selected, session.flagged, session.unread, rowLook);
    const over = dnd.over?.target.kind === 'row' && dnd.over.target.id === id && dnd.over.outcome.kind === 'move' ? dnd.over.outcome : undefined;
    // Before the target when the drop lands before it; after it when the dragged one comes from above and takes its place.
    const edge = over === undefined ? undefined : over.beforeId === id ? 'before' : 'after';
    const dragged = dnd.dragging?.kind === 'agent' && dnd.dragging.id === id;
    const hasChildren = showSubagents && session.subagentCount > 0;
    const open = hasChildren && openAgents[id] === true;
    // The background of an agent: its open look, its state tint (needs you, unseen, flagged), then the body color of its group.
    const base = herdrTint(session.state, false, session.flagged, session.unread, rowLook) ?? bodyClass;
    // A state tint on a colored body is drawn over the plain surface, not over the body color.
    const underlay = bodyClass !== '' && stateTint(session.state, session.flagged, session.unread, rowLook) !== undefined ? STATE_TINT_UNDERLAY : '';
    return (
      <Fragment key={id}>
          <OptionShell
            role="treeitem"
            level={2}
            session={session}
            selected={selected}
            tabbable={id === tabbable}
            onSelect={onSelect}
            look={{ selected: `${tint ?? ''} ${stateTint(session.state, session.flagged, session.unread, rowLook) === undefined ? bodyClass : ''} ${underlay}`, idle: base === '' ? HOVER_ROW : `${base} ${underlay} ${bodyClass === '' ? '' : (stateRing(session.state, session.flagged, session.unread, rowLook) ?? '')} hover:brightness-95` }}
            herdrBox={true}
          dragged={dragged}
            expanded={hasChildren ? open : undefined}
            rowProps={dnd.row(id, groupId)}
            {...(rowMenu.available ? { onMenu: (anchor: Anchor) => rowMenu.open(session, anchor) } : {})}
          >
            <DropBar edge={edge} />
            <HerdrRowBody session={session} selected={selected} now={now} terms={query.terms} showSlot={showSubagents} subagents={hasChildren ? { open, toggle: () => setOpenAgents((current) => ({ ...current, [id]: !open })) } : undefined} {...(rowMenu.available ? { onMenu: (anchor: Anchor) => rowMenu.open(session, anchor) } : {})} />
          </OptionShell>
        {open ? <SubagentRows sessionId={session.sessionId} /> : null}
      </Fragment>
    );
  };

  if (shown.length === 0) {
    return <EmptyNote title="No session to show" hint="Start Claude Code in a terminal and it appears here within 5 seconds." />;
  }
  const movingSession = moving === undefined ? undefined : rowsById.get(moving);
  const configGroup = config === undefined ? undefined : groups?.groups.find((group) => group.id === config.id);
  const dialogGroup = dialogFor === undefined ? undefined : groups?.groups.find((group) => group.id === dialogFor);
  return (
    <>
      <VerticalStack as="div" fill>
        {dnd.hint !== '' && <Banner variant="warning" overlay data={{ 'drop-hint': true }}>{dnd.hint}</Banner>}
        {!(hasGroups || groups === undefined) && (
          <VerticalStack padding="md" gap="gap-0">
            <Text text="No custom group yet: all the agents are below, ungrouped. Use New group in the toolbar to make one." tone="muted" size="sm" />
          </VerticalStack>
        )}
        <ListScroll label="Agents by custom group" role="tree" onKeyDown={onKeyDown}>
          {visibleSections.map((section, index) => (
            <CustomGroupBlock
              key={section.id}
              section={section}
              open={isOpen(section.id)}
              tabbable={visibleIds.length === 0 && index === 0}
              dnd={dnd}
              onToggle={(open) => toggle(section.id, open)}
              onConfig={section.group === null || groups === undefined ? undefined : (anchor) => setConfig({ id: section.id, anchor })}
              renderRow={(session) => renderRow(session, section.group?.id ?? null, section.group?.bodyColor == null ? '' : BODY_LOOK[section.group.bodyColor])}
            />
          ))}
        </ListScroll>
      </VerticalStack>
      {groups !== undefined && movingSession !== undefined ? <MoveToGroupDialog session={movingSession} groups={groups} onClose={() => setMoving(undefined)} /> : null}
      {groups !== undefined && dialogGroup !== undefined ? <GroupDialog group={dialogGroup} memberCount={shown.filter((row) => row.customGroupId === dialogGroup.id).length} groups={groups} onClose={() => setDialogFor(undefined)} /> : null}
      {groups !== undefined && config !== undefined && configGroup !== undefined ? (
        <GroupConfigPanel
          key={configGroup.id}
          group={configGroup}
          anchor={config.anchor}
          groups={groups}
          onClose={() => setConfig(undefined)}
          onMore={() => {
            setDialogFor(configGroup.id);
            setConfig(undefined);
          }}
        />
      ) : null}
      {rowMenu.element}
    </>
  );
}

