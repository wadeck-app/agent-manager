import { ButtonAction, Skeleton, VerticalStack } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import { SelectedBar, type SelectedBarProps } from '#dsl-components/batch/bar/SelectedBar.js';
import { CustomList } from '#dsl-components/lists/modes/CustomList.js';
import { EmptyNote } from '#dsl-components/lists/EmptyNote.js';
import { GroupsList } from '#dsl-components/lists/modes/GroupsList.js';
import { InboxList } from '#dsl-components/lists/modes/InboxList.js';
import { TreeList } from '#dsl-components/lists/modes/TreeList.js';
import type { ListProps } from '#dsl-components/lists/common.js';
import { SHOW_ALL_LABEL, type ModeId, type SessionRowDto } from '#dsl-components/shared.js';

const LISTS: Record<ModeId, (props: ListProps) => ReactNode> = {
  tree: TreeList,
  groups: GroupsList,
  inbox: InboxList,
  custom: CustomList,
};

/** What to do when the registry lists nothing: ended sessions hidden by the filter are named first (they are the likely reason), else how to get one. */
export function emptyHint(hiddenDead: number): string {
  return hiddenDead > 0
    ? `No session is alive. ${hiddenDead} ended ${hiddenDead === 1 ? 'session is' : 'sessions are'} hidden: choose "${SHOW_ALL_LABEL}" in the filter above to see ${hiddenDead === 1 ? 'it' : 'them'}.`
    : 'Start Claude Code in a terminal and it appears here within 5 seconds.';
}

interface ListColumnProps {
  mode: ModeId;
  loading: boolean;
  rows: readonly SessionRowDto[];
  shownRows: SessionRowDto[];
  hiddenDead: number;
  searching: boolean;
  searchText: string;
  onClearSearch: () => void;
  /** The rows in the order of the screen: the batch bar lists them like the list does. */
  orderedRows: readonly SessionRowDto[];
  /** The props every mode of the list takes. */
  list: Omit<ListProps, 'sessions' | 'searching'>;
  groups: SelectedBarProps['groups'];
  onPinMany: SelectedBarProps['onPin'];
  onSeenMany: SelectedBarProps['onSeen'];
}

/** The list of the left pane, or its loading and empty states (no session, no search match). */
export function ListColumn({ mode, loading, rows, shownRows, hiddenDead, searching, searchText, onClearSearch, orderedRows, list, groups, onPinMany, onSeenMany }: ListColumnProps) {
  if (loading) {
    return (
      <VerticalStack role="status" ariaLabel="Loading the sessions">
        <Skeleton decorative count={6} height="1.5rem" />
      </VerticalStack>
    );
  }
  if (rows.length === 0) {
    // One message for an empty registry (the page used to add a blue notice that said the same thing above the workspace).
    return <EmptyNote title="No session to show" hint={emptyHint(hiddenDead)} />;
  }
  if (searching && shownRows.length === 0) {
    return (
      <EmptyNote
        title={`No agent matches '${searchText.trim()}'`}
        hint={list.query.problems.length > 0 ? list.query.problems.join('. ') : 'Check the spelling, or remove a state: or project: filter.'}
        action={<ButtonAction variant="secondary" label="Clear the search" onClick={onClearSearch} />}
      />
    );
  }
  const List = LISTS[mode];
  return (
    <>
      <SelectedBar rows={orderedRows} groups={groups} onPin={onPinMany} onSeen={onSeenMany} />
      <List {...list} sessions={shownRows} searching={searching} />
    </>
  );
}
