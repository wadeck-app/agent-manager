import { Icon, Tooltip, VerticalStack, HorizontalStack, Text, IconButton, Badge } from '@wadeck-app/dsl-ui';
import { useId, useMemo } from 'react';
import { flatten, groupSessions } from '#dsl-components/logic/list/grouping.js';
import { herdrLook } from '#dsl-components/logic/list/herdrRow.js';
import { agentId } from '#dsl-components/logic/states.js';
import { groupText } from '#dsl-components/ui/marks/stateLook.js';
import { GROUP_STATE_EDGE, GroupHeaderName } from '#dsl-components/ui/marks/groupHeaderLook.js';
import { useUiVariant } from '#dsl-components/ui/UiVariants.js';
import { tabbableId, useListKeys } from '#dsl-components/ui/hooks.js';
import { useCollapsed } from '#dsl-components/ui/useCollapsed.js';
import { detailLine, type ListProps } from '../common.js';
import { useRowLook } from '../row/RowLookContext.js';
import { EmptyNote } from '../EmptyNote.js';
import { Highlight } from '../row/Highlight.js';
import { GroupSelectBox } from '../custom/GroupSelectBox.js';
import { ListScroll } from './ListScroll.js';
import { OptionShell } from '../row/OptionShell.js';
import { ProjectLabel } from '../row/ProjectLabel.js';
import { RowMarks } from '../row/RowMarks.js';
import { StateIconTip } from '../row/StateIconTip.js';
import { TimeInState } from '../row/TimeInState.js';
import { RowMenuButton } from '../rowactions/RowMenuButton.js';
import { REMOTE_READ_ONLY_REASON } from '#dsl-components/remote/remoteRows.js';
import { useRowMenu } from '../rowactions/useRowMenu.js';

/**
 * Herdr-style groups: Pinned, Needs you, Done, Working, Idle (then Other and Ended when they exist), each with its count; a group without a row is not shown
 * (so a search hides the empty ones). Inside a group the order is decision 46. One look: two lines per row (folder and session name, then why it needs you or
 * what it did last); the option `preview` off drops the second line.
 */
/** Other and Ended are rarely what the user is after: they start collapsed until the user opens them (the choice is remembered per group). */
const COLLAPSED_BY_DEFAULT = { other: true, ended: true } as const;

export function GroupsList({ sessions, selectedId, onSelect, now, query, searching, options, marks, rowActions }: ListProps) {
  const rowLook = useRowLook();
  const prefix = useId();
  // The "..." menu of every row: flag, unread, pin, mark seen (no groups here: no Move).
  const rowMenu = useRowMenu({ marks, rowActions, onMove: undefined });
  const preview = options.groups.preview;
  const headerStyle = useUiVariant('groupHeader');
  const groups = useMemo(() => groupSessions(sessions), [sessions]);
  const { isCollapsed, toggle } = useCollapsed(COLLAPSED_BY_DEFAULT);
  // While searching every group is open: a match inside a collapsed group would be invisible.
  const collapsedNow = (id: string): boolean => !searching && isCollapsed(id);
  const ids = useMemo(() => flatten(groups.filter((group) => !(!searching && isCollapsed(group.id)))).map(agentId), [groups, isCollapsed, searching]);
  const tabbable = tabbableId(ids, selectedId);
  const onKeyDown = useListKeys({ onSelect });

  if (groups.length === 0) {
    return <EmptyNote title="No session to show" hint="Start Claude Code in a terminal and it appears here within 5 seconds." />;
  }
  return (
    <>
      {rowMenu.element}
      <ListScroll label="Agents" onKeyDown={onKeyDown}>
        {groups.map((group) => {
          const headingId = `${prefix}-${group.id}`;
          const collapsed = collapsedNow(group.id);
          return (
            <VerticalStack key={group.id} as="section" role="group" ariaLabel={group.label} gap="gap-0.5" padding="sm" data-group={group.id}>
              <HorizontalStack
                id={headingId}
                align="items-center"
                gap="gap-1.5"
                data-sticky="true"
              >
                {/* Selection mode only: before the button (a box inside a button is invalid), at the x of the boxes of the rows (14 px). */}
                <GroupSelectBox ids={group.sessions.map(agentId)} name={group.label} />
                <IconButton
                  aria-expanded={!collapsed}
                  aria-label={`${group.label}, ${group.sessions.length}`}
                  icon={collapsed ? 'chevron-right' : 'chevron-down'}
                  onClick={() => toggle(group.id)}
                  size="icon-sm"
                  variant="ghost"
                />
                {group.id === 'pinned' ? <Icon name="pin" size="sm" invisible={false} /> : null}
                <GroupHeaderName variant={headerStyle} text={group.label} textClass={groupText(group.id)} />
                <Badge label={String(group.sessions.length)} variant="default" size="sm" />
              </HorizontalStack>
              <VerticalStack gap="gap-0.5">
                {(collapsed ? [] : group.sessions).map((session) => {
                  const id = agentId(session);
                  const line = detailLine(session);
                  return (
                    <OptionShell key={id} session={session} selected={id === selectedId} tabbable={id === tabbable} onSelect={onSelect} multiline look={herdrLook(session.state, session.flagged, session.unread, rowLook)} {...(rowMenu.available ? { onMenu: (anchor: { x: number; y: number }) => rowMenu.open(session, anchor) } : {})}>
                      <HorizontalStack align="items-start" gap="gap-2.5">
                        <StateIconTip session={session} />
                        <VerticalStack gap="gap-0.5" fill>
                          {/* One line, never wrapping: name (takes the room), marks as icons, then the age and the "..." button in their fixed columns, so the ages and the buttons of all the rows are vertical axes. */}
                          <HorizontalStack align="items-center" gap="gap-2">
                            <ProjectLabel session={session} selected={id === selectedId} terms={query.terms} line={line} />
                            <RowMarks session={session} iconOnly />
                            <TimeInState session={session} now={now} />
                            {rowMenu.available ? (
                              <RowMenuButton name={session.displayName} onMenu={(anchor) => rowMenu.open(session, anchor)} {...(session.remote === undefined ? {} : { readOnlyReason: REMOTE_READ_ONLY_REASON })} />
                            ) : null}
                          </HorizontalStack>
                          {preview && line !== '' ? (
                            <Tooltip content={line} describe={false}>
                              <HorizontalStack
                                as="span"
                                data-tip-fit=""
                              >
                                <Highlight text={line} terms={query.terms} />
                              </HorizontalStack>
                            </Tooltip>
                          ) : null}
                        </VerticalStack>
                      </HorizontalStack>
                    </OptionShell>
                  );
                })}
              </VerticalStack>
            </VerticalStack>
          );
        })}
      </ListScroll>
    </>
  );
}
