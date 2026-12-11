import { Fragment, useMemo, useState, type KeyboardEvent } from 'react';
import { partitionByGroup } from '../logic/customGroups.js';
import { HERDR_ROW_BOX, herdrTint } from '../logic/herdrRow.js';
import { isTypingTarget } from '../logic/nav.js';
import { agentId } from '../logic/states.js';
import { buildTree, flatByUrgency, quietFolders, type FolderNode } from '../logic/tree.js';
import type { AgentRow } from '../data/types.js';
import { useUiVariant } from '../ui/UiVariants.js';
import { tabbableId, useListKeys } from '../ui/hooks.js';
import type { ListProps } from './common.js';
import { EmptyNote } from './EmptyNote.js';
import { FolderNodeRow } from './FolderNodeRow.js';
import { useTreeOpenState } from './useTreeOpenState.js';
import { RollupLight } from './RollupLight.js';
import { HerdrRowBody } from './HerdrRowBody.js';
import { CustomGroupSection } from './CustomGroupSection.js';
import { DropBar } from './DropBar.js';
import { GroupDialog } from './GroupDialog.js';
import { GroupSelectBox } from './GroupSelectBox.js';
import { ListScroll } from './ListScroll.js';
import { MoveToGroupDialog } from './MoveToGroupDialog.js';
import { OptionShell } from './OptionShell.js';
import { SubagentRows } from './SubagentRows.js';
import { useGroupDnd } from './useGroupDnd.js';
import { moveMemberByKey, reorderHeaderByKey, toggleKey, useRefocus } from './useGroupKeys.js';
import { useRowLook } from './RowLookContext.js';
import { useRowMenu } from './useRowMenu.js';
import { TIP_FIT } from '../ui/tipWrap.js';

/**
 * The agents as a tree. Option `grouping`: `workspace` puts the working directories (folders) as parents, each showing the worst state of its agents; `none`
 * is a flat list of agents (most urgent first) with the folder in the row. Option `expansion`: `all` opens every folder; `attention` opens only the folders that
 * hold something that needs you (Needs you, Done, unknown status) and opens the sub-agents of the agents that want you. A folder you opened or closed by
 * hand keeps your choice; the folder of the selected agent is opened; while searching every folder is open (the choice comes back when the search ends).
 * An agent that started sub-agents has a chevron (and ArrowRight / ArrowLeft): opening it fetches its sub-agent tree (the log route sends it) and nests the
 * sub-agents under it. They are listed, not selectable: the sub-agent logs are not served.
 */
export function TreeList({ sessions: shown, selectedId, onSelect, now, query, searching, options, groups, marks, rowActions }: ListProps) {
  const rowLook = useRowLook();
  const { grouping, expansion } = options.tree;
  // The view option "Show sub-agents under each agent": off, no row has a chevron, children or expansion state (the count chip stays).
  const showSubagents = options.subagents.show;
  // The custom groups come first; what no group claims is the automatic tree (by workspace, or flat) below them.
  const { sections, ungrouped: sessions } = useMemo(() => partitionByGroup(shown, groups?.groups ?? [], searching), [shown, groups, searching]);
  const hasGroups = (groups?.groups.length ?? 0) > 0;
  const dnd = useGroupDnd(groups);
  // The look of the headers of the folders (the A/B question ui-group-header applies to them as well as to the custom groups).
  const headerStyle = useUiVariant('groupHeader');
  const [moving, setMoving] = useState<string | undefined>(undefined);
  const [editing, setEditing] = useState<string | undefined>(undefined);
  // The "..." menu of every row: move to a group, flag, unread, pin, mark seen (what the page gave).
  const rowMenu = useRowMenu({ marks, rowActions, onMove: groups === undefined ? undefined : setMoving });
  // The element to focus once the list was redrawn after a keyboard move (the row or header moved in the DOM and the browser drops its focus).
  const refocus = useRefocus();
  const nodes = useMemo(() => buildTree(sessions), [sessions]);
  const flat = useMemo(() => flatByUrgency(sessions), [sessions]);
  const quiet = useMemo(() => new Set(quietFolders(nodes)), [nodes]);
  const { isOpen, toggleFolder, groupOpen, toggleGroup, agentsOpen, toggleAgents } = useTreeOpenState({ nodes, sections, quiet, selectedId, searching, expansion, groups });

  // Not memoised on purpose: it reads isOpen, which closes over the overrides and the options.
  const visibleIds = [...sections.flatMap((section) => (groupOpen(section) ? section.sessions.map(agentId) : [])), ...(grouping === 'none' ? flat.map(agentId) : nodes.flatMap((node) => (isOpen(node) ? node.sessions.map(agentId) : [])))];
  const tabbable = tabbableId(visibleIds, selectedId);
  const listKeys = useListKeys({ onSelect });
  // M opens the Move dialog of the focused agent; Alt+Up and Alt+Down move the focused agent inside its group, or the focused group among the groups.
  const keyboardGroupMove = (event: KeyboardEvent<HTMLElement>, id: string | undefined, session: AgentRow | undefined): boolean => {
    if (groups === undefined) {
      return false;
    }
    if (!event.altKey && event.key === 'm' && id !== undefined && session !== undefined) {
      event.preventDefault();
      setMoving(id);
      return true;
    }
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
      return false;
    }
    const step = event.key === 'ArrowUp' ? -1 : 1;
    if (reorderHeaderByKey(event, step, groups, refocus)) {
      return true;
    }
    const section = session?.customGroupId === null || session === undefined ? undefined : sections.find((candidate) => candidate.group.id === session.customGroupId);
    if (id !== undefined && section !== undefined) {
      event.preventDefault();
      moveMemberByKey(groups, refocus, id, section.group.id, section.sessions.map(agentId), step);
      return true;
    }
    return false;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const row = (event.target as HTMLElement).closest<HTMLElement>('[data-session-id]');
    const id = row?.dataset['sessionId'];
    const session = id === undefined ? undefined : shown.find((candidate) => agentId(candidate) === id);
    if (groups !== undefined && !isTypingTarget(event.target) && !event.ctrlKey && !event.metaKey && keyboardGroupMove(event, id, session)) {
      return;
    }
    if (showSubagents && id !== undefined && session !== undefined && session.subagentCount > 0 && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      event.preventDefault();
      toggleAgents(id, event.key === 'ArrowRight');
      return;
    }
    listKeys(event);
  };

  // `underFolder`: the row sits under the header of its own folder (the workspace tree), so the folder text on the row would only repeat that header.
  const agentRow = (session: AgentRow, level: 1 | 2, members?: readonly string[], underFolder = false) => {
    const id = agentId(session);
    const edge = dnd.over?.kind === 'row' && dnd.over.id === id ? (dnd.over.after ? 'after' : 'before') : undefined;
    const dragged = dnd.dragging?.kind === 'agent' && dnd.dragging.id === id;
    const hasChildren = showSubagents && session.subagentCount > 0;
    const open = hasChildren && agentsOpen(session);
    const selected = id === selectedId;
    const tint = herdrTint(session.state, selected, session.flagged, session.unread, rowLook);
    const idleTint = herdrTint(session.state, false, session.flagged, session.unread, rowLook);
    return (
      <Fragment key={id}>
        <OptionShell
          role="treeitem"
          level={level}
          session={session}
          selected={selected}
          tabbable={id === tabbable}
          onSelect={onSelect}
          look={{ selected: tint ?? '', idle: idleTint === undefined ? 'hover:bg-muted-bg' : `${idleTint} hover:brightness-95` }}
          className={`group relative ${HERDR_ROW_BOX} ${dragged ? 'opacity-50' : ''}`}
          expanded={hasChildren ? open : undefined}
          rowProps={dnd.row(id, session.customGroupId, members)}
          {...(rowMenu.available ? { onMenu: (anchor: { x: number; y: number }) => rowMenu.open(session, anchor) } : {})}
        >
          <DropBar edge={edge} />
          <HerdrRowBody
            session={session}
            hideFolder={underFolder}
            selected={selected}
            now={now}
            terms={query.terms}
            showSlot={showSubagents}
            subagents={hasChildren ? { open, toggle: () => toggleAgents(id, !open) } : undefined}
            {...(rowMenu.available ? { onMenu: (anchor: { x: number; y: number }) => rowMenu.open(session, anchor) } : {})}
          />
        </OptionShell>
        {open ? <SubagentRows sessionId={session.sessionId} /> : null}
      </Fragment>
    );
  };

  if (shown.length === 0) {
    return <EmptyNote title="No session to show" hint="Start Claude Code in a terminal and it appears here within 5 seconds." />;
  }
  const groupRows = sections.map((section, index) => (
    <CustomGroupSection
      key={section.group.id}
      section={section}
      open={groupOpen(section)}
      tabbable={visibleIds.length === 0 && index === 0}
      dnd={dnd}
      onToggle={(open) => toggleGroup(section.group.id, open)}
      onEdit={() => setEditing(section.group.id)}
      renderRow={(session) => agentRow(session, 2, section.sessions.map(agentId))}
    />
  ));
  const automatic =
    grouping === 'none'
      ? flat.map((session) => agentRow(session, 1))
      : nodes.map((node) => (
          <FolderNodeRow
            key={node.cwd}
            node={node}
            open={isOpen(node)}
            tabbable={visibleIds.length === 0 && sections.length === 0 && node === nodes[0]}
            headerStyle={headerStyle}
            onToggle={(open) => toggleFolder(node, open)}
            onKey={(event) => toggleKey(event, isOpen(node), (open) => toggleFolder(node, open))}
          >
            {node.sessions.map((session) => agentRow(session, 2, undefined, true))}
          </FolderNodeRow>
        ));
  const movingSession = moving === undefined ? undefined : shown.find((session) => agentId(session) === moving);
  const editingGroup = editing === undefined ? undefined : groups?.groups.find((group) => group.id === editing);
  const dialogs = (
    <>
      {rowMenu.element}
      {groups !== undefined && movingSession !== undefined ? <MoveToGroupDialog session={movingSession} groups={groups} onClose={() => setMoving(undefined)} /> : null}
      {groups !== undefined && editingGroup !== undefined ? (
        <GroupDialog group={editingGroup} memberCount={shown.filter((session) => session.customGroupId === editingGroup.id).length} groups={groups} onClose={() => setEditing(undefined)} />
      ) : null}
    </>
  );
  if (!hasGroups) {
    return (
      <>
        <ListScroll label={grouping === 'none' ? 'Agents' : 'Agents by folder'} role="tree" onKeyDown={onKeyDown}>
          {automatic}
        </ListScroll>
        {dialogs}
      </>
    );
  }
  const ungroupedOver = dnd.over?.kind === 'ungrouped';
  return (
    <>
      <ListScroll label="Agents by group" role="tree" onKeyDown={onKeyDown}>
        {groupRows}
        <div role="group" aria-label="Ungrouped" data-ungrouped="" {...dnd.ungrouped()} className={`min-h-am-hit ${ungroupedOver ? 'ring-2 ring-inset ring-primary' : ''}`}>
          <p className="border-t border-border px-3 pb-1 pt-3 text-xs font-medium text-muted">{grouping === 'none' ? 'Ungrouped' : 'Ungrouped, by workspace'}</p>
          {sessions.length === 0 ? (
            <p className="px-3 py-2 text-xs text-muted">{searching ? 'No ungrouped agent matches.' : 'Every agent is in a group. Drop one here to take it out of its group.'}</p>
          ) : (
            automatic
          )}
        </div>
      </ListScroll>
      {dialogs}
    </>
  );
}
