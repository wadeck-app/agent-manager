import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useFolderLists, useFolderRoots } from '#dsl-components/data/useFolders.js';
import { pickOf, type FolderPick } from '#dsl-components/logic/forms/folderPicker.js';
import type { FolderEntryDto } from '#dsl-components/shared.js';
import { EmptyLine } from '../lines/EmptyLine.js';
import { FailedLine } from '../lines/FailedLine.js';
import { LoadingLine } from '../lines/LoadingLine.js';
import { RootsNote } from '../lines/RootsNote.js';
import { TreeRowView } from './TreeRowView.js';
import { buildRows, keyActions, rootEntriesOf, type FolderRow } from './treeModel.js';
import { FieldText, Icon, VerticalStack } from '@wadeck-app/dsl-ui';
import { PickerPanelWrapper } from '#dsl-forks/PickerPanelWrapper.js';
import { TreeKeyboardList } from '#dsl-forks/TreeKeyboardList.js';

export interface TreeProps {
  /** The text of the Folder field: the row of that folder is highlighted. */
  value: string;
  onPick: (pick: FolderPick) => void;
  disabled: boolean;
}

/**
 * V1, the tree: the roots at the top, a folder opens in place (the folders below it are read when it opens) like the explorer of a code editor.
 * A click picks the folder and opens or closes it; Right opens, Left closes (or goes to the parent), Up and Down walk the visible folders, Home and End jump.
 * The filter keeps the folders whose name matches, at every level that is open.
 */
export function FolderTree({ value, onPick, disabled }: TreeProps) {
  const roots = useFolderRoots();
  const { lists, ensure, reload } = useFolderLists();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [filter, setFilter] = useState('');
  const [active, setActive] = useState<string | undefined>(undefined);
  const focusAfter = useRef(false);
  const box = useRef<HTMLUListElement>(null);

  const rootEntries: FolderEntryDto[] = useMemo(
    () => (roots.state.status === 'ready' ? rootEntriesOf(roots.state.value.roots) : []),
    [roots.state],
  );

  // A single root is opened for the user: the first thing they would do.
  const [autoOpened, setAutoOpened] = useState(false);
  useEffect(() => {
    const only = rootEntries.length === 1 ? rootEntries[0] : undefined;
    if (!autoOpened && only !== undefined) {
      setAutoOpened(true);
      setExpanded(new Set([only.path]));
      ensure(only.path);
    }
  }, [rootEntries, autoOpened, ensure]);

  const rows = useMemo(() => buildRows(rootEntries, expanded, lists, filter), [rootEntries, expanded, lists, filter]);

  const folders = rows.filter((row): row is FolderRow => row.kind === 'folder');
  const current = active !== undefined && folders.some((row) => row.path === active) ? active : folders[0]?.path;

  useEffect(() => {
    if (!focusAfter.current || active === undefined) {
      return;
    }
    focusAfter.current = false;
    Array.from(box.current?.querySelectorAll<HTMLElement>('[data-folder-path]') ?? [])
      .find((element) => element.dataset['folderPath'] === active)
      ?.focus();
  }, [active]);

  const toggle = (path: string, open: boolean): void => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (open) {
        next.add(path);
      } else {
        next.delete(path);
      }
      return next;
    });
    if (open) {
      ensure(path);
    }
  };

  const choose = (row: FolderRow): void => {
    setActive(row.path);
    onPick(pickOf(row.entry));
    toggle(row.path, !row.expanded);
  };

  const move = (target: string | undefined): void => {
    if (target !== undefined) {
      focusAfter.current = true;
      setActive(target);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>): void => {
    const actions = keyActions(folders, folders.findIndex((row) => row.path === current), { move, toggle, choose });
    const action = actions?.[event.key];
    if (action === undefined) {
      return;
    }
    action();
    event.preventDefault();
  };

  return (
    <VerticalStack gap="gap-1.5" data-folder-picker="tree">
      <RootsNote note={roots.state.status === 'ready' ? roots.state.value.note : ''} />
      <FieldText
        label="Filter the folders"
        hideLabel
        size="sm"
        icon={<Icon name="search" size="sm" aria-hidden="true" />}
        value={filter}
        onChange={setFilter}
        disabled={disabled}
        onKeyDown={(event) => {
          // Enter in a filter must not submit the dialog (it would launch).
          if (event.key === 'Enter') {
            event.preventDefault();
          }
        }}
        placeholder="Filter the open folders"
        autoComplete="off"
        spellCheck={false}
      />
      <PickerPanelWrapper>
        {roots.state.status === 'loading' ? <LoadingLine what="Reading the folders you can browse..." /> : null}
        {roots.state.status === 'failed' ? <FailedLine text={roots.state.text} onRetry={roots.retry} /> : null}
        {roots.state.status === 'ready' && rootEntries.length === 0 ? <EmptyLine>Nothing to browse yet. Type the path in the Folder field, or add a folder with: agent-manager launch-roots add &lt;path&gt;</EmptyLine> : null}
        {rows.length > 0 ? (
          <TreeKeyboardList listRef={box} ariaLabel="Folders" onKeyDown={onKeyDown}>
            {rows.map((row) => (
              <TreeRowView key={row.kind === 'folder' ? row.path : row.key} row={row} value={value} disabled={disabled} current={current} onChoose={choose} onActivate={setActive} onRetry={reload} />
            ))}
          </TreeKeyboardList>
        ) : null}
      </PickerPanelWrapper>
    </VerticalStack>
  );
}
