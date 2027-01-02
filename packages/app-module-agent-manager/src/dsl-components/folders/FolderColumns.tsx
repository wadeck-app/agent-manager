import { HorizontalStack, Icon, VerticalStack } from '@wadeck-app/dsl-ui';
import { HorizontalScroller } from '#dsl-forks/HorizontalScroller.js';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useFolderLists, useFolderRoots, type Loadable } from '../data/useFolders.js';
import { pickOf, type FolderPick } from '../logic/forms/folderPicker.js';
import type { FolderEntryDto, FolderListOk } from '../shared.js';
import { BranchBadge } from './lines/BranchBadge.js';
import { EmptyLine } from './lines/EmptyLine.js';
import { FailedLine } from './lines/FailedLine.js';
import { FolderGlyph } from './lines/FolderGlyph.js';
import { LoadingLine } from './lines/LoadingLine.js';
import { RootsNote } from './lines/RootsNote.js';
import { TruncatedLine } from './lines/TruncatedLine.js';
import { ColumnsPickerRow } from '#dsl-forks/ColumnsPickerRow.js';
import { ColumnsPickerList } from '#dsl-forks/ColumnsPickerList.js';


export interface ColumnsProps {
  value: string;
  onPick: (pick: FolderPick) => void;
  disabled: boolean;
}

interface Column {
  /** The folder whose subfolders the column lists; undefined for the first column (the roots). */
  parent: string | undefined;
  /** The folder selected in this column: it opens the next one. */
  selected: string | undefined;
}

/**
 * V2, Miller columns (the Finder, ranger and yazi): the roots in the first column, the subfolders of the selected folder in the next, left to right. A click or
 * Enter selects a folder and opens its column (and fills the Folder field); Up and Down walk a column, Right goes into the next column (opening the folder first when
 * it is not open), Left goes back to the selected folder of the previous column. Walking does not read anything: only a selection does.
 */
export function FolderColumns({ value, onPick, disabled }: ColumnsProps) {
  const roots = useFolderRoots();
  const { lists, ensure, reload } = useFolderLists();
  const [trail, setTrail] = useState<readonly string[]>([]);
  // Where the focus goes once that column has options: a request made before the folder was read.
  const [want, setWant] = useState<{ column: number } | undefined>(undefined);
  const scroller = useRef<HTMLDivElement>(null);

  const rootEntries: FolderEntryDto[] = useMemo(
    () => (roots.state.status === 'ready' ? roots.state.value.roots.map((root) => ({ name: root.name, path: root.path, hasGit: false, isRecent: false, isKnownProject: false, isLink: false })) : []),
    [roots.state],
  );

  const [autoOpened, setAutoOpened] = useState(false);
  useEffect(() => {
    const only = rootEntries.length === 1 ? rootEntries[0] : undefined;
    if (!autoOpened && only !== undefined) {
      setAutoOpened(true);
      setTrail([only.path]);
      ensure(only.path);
    }
  }, [rootEntries, autoOpened, ensure]);

  const columns: Column[] = [{ parent: undefined, selected: trail[0] }, ...trail.map((path, index) => ({ parent: path, selected: trail[index + 1] }))];

  const entriesOf = (column: Column): Loadable<{ entries: readonly FolderEntryDto[]; list?: FolderListOk }> => {
    if (column.parent === undefined) {
      return roots.state.status === 'ready' ? { status: 'ready', value: { entries: rootEntries } } : roots.state;
    }
    const list = lists[column.parent];
    if (list === undefined) {
      return { status: 'loading' };
    }
    return list.status === 'ready' ? { status: 'ready', value: { entries: list.value.entries, list: list.value } } : list;
  };

  const columnElement = (index: number): HTMLElement | null => scroller.current?.querySelector<HTMLElement>(`[data-column="${index}"]`) ?? null;
  const entryPoint = (index: number): HTMLElement | null => columnElement(index)?.querySelector<HTMLElement>('[role="option"][tabindex="0"]') ?? null;

  // The next column scrolls into view when it opens, and takes the focus when the user asked for it with the keyboard.
  useEffect(() => {
    const box = scroller.current;
    if (box !== null) {
      box.scrollLeft = box.scrollWidth;
    }
  }, [trail.length]);
  useEffect(() => {
    if (want === undefined) {
      return;
    }
    const target = entryPoint(want.column);
    if (target !== null) {
      setWant(undefined);
      target.focus();
    }
  });

  const select = (columnIndex: number, entry: FolderEntryDto, focusNext: boolean): void => {
    setTrail([...trail.slice(0, columnIndex), entry.path]);
    ensure(entry.path);
    onPick(pickOf(entry));
    setWant(focusNext ? { column: columnIndex + 1 } : undefined);
  };

  const onKeyDown = (columnIndex: number, entries: readonly FolderEntryDto[]) => (event: KeyboardEvent<HTMLDivElement>) => {
    const options = Array.from(columnElement(columnIndex)?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
    const at = options.findIndex((option) => option === document.activeElement);
    const entry = entries[at];
    if (at < 0 || entry === undefined) {
      return;
    }
    const actions: Record<string, () => void> = {
      ArrowDown: () => options[Math.min(at + 1, options.length - 1)]?.focus(),
      ArrowUp: () => options[Math.max(at - 1, 0)]?.focus(),
      Home: () => options[0]?.focus(),
      End: () => options[options.length - 1]?.focus(),
      ArrowRight: () => {
        if (trail[columnIndex] === entry.path) {
          setWant({ column: columnIndex + 1 });
        } else {
          select(columnIndex, entry, true);
        }
      },
      ArrowLeft: () => {
        if (columnIndex > 0) {
          entryPoint(columnIndex - 1)?.focus();
        }
      },
      Enter: () => select(columnIndex, entry, false),
      ' ': () => select(columnIndex, entry, false),
    };
    const action = actions[event.key];
    if (action === undefined) {
      return;
    }
    action();
    event.preventDefault();
  };

  return (
    <VerticalStack data-folder-picker="columns" gap="gap-0">
      <RootsNote note={roots.state.status === 'ready' ? roots.state.value.note : ''} />
      <HorizontalScroller elementRef={scroller}>
        <HorizontalStack gap="gap-0" align="items-stretch" wrap={false}>
          {columns.map((column, index) => {
            const state = entriesOf(column);
            const entries = state.status === 'ready' ? state.value.entries : [];
            const entryPointPath = column.selected ?? entries[0]?.path;
            const label = column.parent === undefined ? 'Roots' : `Folders in ${column.parent}`;
            return (
              <VerticalStack key={column.parent ?? 'roots'} data-column={index} gap="gap-0" fill={true} align="items-stretch">
                {state.status === 'loading' ? <LoadingLine what={column.parent === undefined ? 'Reading the folders you can browse...' : 'Reading the folder...'} /> : null}
                {state.status === 'failed' ? <FailedLine text={state.text} onRetry={column.parent === undefined ? roots.retry : () => reload(column.parent!)} /> : null}
                {state.status === 'ready' && entries.length === 0 ? (
                  <EmptyLine>{column.parent === undefined ? 'Nothing to browse yet. Type the path in the Folder field, or add a folder with: agent-manager launch-roots add <path>' : 'No subfolder.'}</EmptyLine>
                ) : null}
                {entries.length > 0 ? (
                  <ColumnsPickerList
                    ariaLabel={label}
                    onKeyDown={onKeyDown(index, entries)}
                  >
                    {entries.map((entry) => {
                      const open = column.selected === entry.path;
                      return (
                        <ColumnsPickerRow
                          key={entry.path}
                          selected={open}
                          tabIndex={entry.path === entryPointPath ? 0 : -1}
                          onClick={() => (disabled ? undefined : select(index, entry, false))}
                          tooltipContent={entry.path}
                        >
                          <FolderGlyph entry={entry} />
                          {entry.name}
                          <BranchBadge branch={entry.branch} />
                          <Icon name="chevron-right" size="sm" tone="muted" />
                        </ColumnsPickerRow>
                      );
                    })}
                  </ColumnsPickerList>
                ) : null}
                {state.status === 'ready' && state.value.list?.truncated === true ? <TruncatedLine limit={state.value.list.limit} /> : null}
              </VerticalStack>
            );
          })}
        </HorizontalStack>
      </HorizontalScroller>
    </VerticalStack>
  );
}
