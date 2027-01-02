import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useFolderLists, useFolderRoots } from '../data/useFolders.js';
import { folderName, pickOf, samePath, type FolderPick } from '../logic/forms/folderPicker.js';
import type { FolderEntryDto } from '../shared.js';
import { Icon, IconButton, Tooltip, HorizontalStack, VerticalStack, CompactSelect, Text, ListRow, ButtonAction } from '@wadeck-app/dsl-ui';
import { BranchBadge } from './lines/BranchBadge.js';
import { EmptyLine } from './lines/EmptyLine.js';
import { FailedLine } from './lines/FailedLine.js';
import { FolderGlyph } from './lines/FolderGlyph.js';
import { LoadingLine } from './lines/LoadingLine.js';
import { RootsNote } from './lines/RootsNote.js';
import { TruncatedLine } from './lines/TruncatedLine.js';

export interface ExplorerProps {
  value: string;
  onPick: (pick: FolderPick) => void;
  disabled: boolean;
}

/**
 * V4, the explorer: a path bar (click a segment to go back to it), an Up button, a switch between the roots, and one list of the subfolders of the folder you are in.
 * A click picks a folder; opening it (the arrow at the right of the row, a double click, Enter or Right) goes into it and picks it too, so the Folder field is always
 * the last folder you pointed at. Left or Backspace goes up, Space picks without opening, Up and Down walk the list.
 */
export function FolderExplorer({ value, onPick, disabled }: ExplorerProps) {
  const roots = useFolderRoots();
  const { lists, ensure, reload } = useFolderLists();
  const [dir, setDir] = useState<string | undefined>(undefined);
  const box = useRef<HTMLUListElement>(null);
  const rootsId = useId();

  // The first root is where the explorer starts.
  const firstRoot = roots.state.status === 'ready' ? roots.state.value.roots[0]?.path : undefined;
  useEffect(() => {
    if (dir === undefined && firstRoot !== undefined) {
      setDir(firstRoot);
      ensure(firstRoot);
    }
  }, [dir, firstRoot, ensure]);

  const go = (path: string): void => {
    setDir(path);
    ensure(path);
  };

  const enter = (entry: FolderEntryDto): void => {
    onPick(pickOf(entry));
    go(entry.path);
  };

  const list = dir === undefined ? undefined : lists[dir];
  const here = list?.status === 'ready' ? list.value : undefined;
  const rootList = roots.state.status === 'ready' ? roots.state.value.roots : [];
  // The root the current folder is under: the first crumb of its listing.
  const currentRoot = here?.breadcrumbs[0]?.path ?? rootList.find((root) => dir !== undefined && samePath(root.path, dir))?.path ?? '';

  const rows = (): HTMLButtonElement[] => Array.from(box.current?.querySelectorAll<HTMLButtonElement>('[data-explorer-row]') ?? []);

  // On container keydown, delegate to focused ListRow's handlers or navigate between rows
  const onContainerKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const all = rows();
    const focused = all.find((row) => row === document.activeElement);
    const at = focused ? all.indexOf(focused) : -1;
    const entry = at >= 0 ? here?.entries[at] : undefined;

    if (at < 0 || entry === undefined) {
      return;
    }

    const up = (): void => {
      if (here?.parent !== null && here?.parent !== undefined) {
        go(here.parent);
      }
    };

    const actions: Record<string, () => void> = {
      ArrowDown: () => all[Math.min(at + 1, all.length - 1)]?.focus(),
      ArrowUp: () => all[Math.max(at - 1, 0)]?.focus(),
      Home: () => all[0]?.focus(),
      End: () => all[all.length - 1]?.focus(),
      Enter: () => enter(entry),
      ArrowRight: () => enter(entry),
      ' ': () => onPick(pickOf(entry)),
      ArrowLeft: up,
      Backspace: up,
    };

    const action = actions[event.key];
    if (action === undefined) {
      return;
    }
    action();
    event.preventDefault();
  };

  // The stacks take no onKeyDown: the key handling is attached to the list element itself (its keys go beyond ListRowGroup's arrows: Enter opens, Left and Backspace go up, Space picks).
  // The handler is read through a ref so the listener is attached once per list element, not on every render.
  const keyHandler = useRef(onContainerKeyDown);
  keyHandler.current = onContainerKeyDown;
  const listShown = here !== undefined && here.entries.length > 0;
  useEffect(() => {
    const element = box.current;
    if (element === null) {
      return undefined;
    }
    const listener = (event: globalThis.KeyboardEvent): void => keyHandler.current(event as unknown as KeyboardEvent<HTMLElement>);
    element.addEventListener('keydown', listener);
    return () => element.removeEventListener('keydown', listener);
  }, [listShown]);

  return (
    <VerticalStack data-folder-picker="explorer" gap="gap-3">
      <RootsNote note={roots.state.status === 'ready' ? roots.state.value.note : ''} />
      <HorizontalStack gap="gap-2" align="items-center" wrap>
        <Tooltip content={here === undefined ? 'no folder is open' : 'this is a root: the list cannot go above it'}>
          <IconButton
            icon="arrow-up"
            aria-label="Up one folder"
            disabled={disabled || here === undefined || here.parent === null}
            onClick={() => (here?.parent === null || here === undefined ? undefined : go(here.parent))}
          />
        </Tooltip>
        {rootList.length > 1 ? (
          <CompactSelect
            ariaLabel="Root folder"
            value={currentRoot}
            disabled={disabled}
            onChange={(value) => go(value)}
            options={
              currentRoot === '' || rootList.some((root) => samePath(root.path, currentRoot))
                ? rootList.map((root) => ({ value: root.path, label: root.path }))
                : [{ value: currentRoot, label: currentRoot }, ...rootList.map((root) => ({ value: root.path, label: root.path }))]
            }
          />
        ) : null}
        <HorizontalStack as="nav" ariaLabel="Path" gap="gap-1" align="items-center" wrap>
          {here === undefined ? (
            <Text text={dir === undefined ? 'No folder open' : dir} size="sm" />
          ) : null}
          {here?.breadcrumbs.map((crumb, index) => {
            const last = index === here.breadcrumbs.length - 1;
            return (
              <HorizontalStack key={crumb.path} gap="gap-1" align="items-center" as="span" data-breadcrumb-current={last ? 'true' : undefined}>
                {index > 0 ? <Icon name="chevron-right" invisible /> : null}
                <Tooltip content={crumb.path}>
                  <ButtonAction
                    label={index === 0 ? folderName(crumb.path) : crumb.name}
                    variant="ghost"
                    disabled={disabled}
                    current={last ? 'page' : undefined}
                    onClick={() => {
                      onPick({ path: crumb.path, name: index === 0 ? here.breadcrumbs[0]!.name : crumb.name });
                      go(crumb.path);
                    }}
                  />
                </Tooltip>
              </HorizontalStack>
            );
          })}
        </HorizontalStack>
      </HorizontalStack>
      <VerticalStack gap="gap-2">
        {roots.state.status === 'loading' || (list === undefined && roots.state.status === 'ready' && rootList.length > 0) || list?.status === 'loading' ? <LoadingLine what="Reading the folder..." /> : null}
        {roots.state.status === 'failed' ? <FailedLine text={roots.state.text} onRetry={roots.retry} /> : null}
        {roots.state.status === 'ready' && rootList.length === 0 ? <EmptyLine>Nothing to browse yet. Type the path in the Folder field, or add a folder with: agent-manager launch-roots add &lt;path&gt;</EmptyLine> : null}
        {list?.status === 'failed' && dir !== undefined ? <FailedLine text={list.text} onRetry={() => reload(dir)} /> : null}
        {here !== undefined && here.entries.length === 0 ? <EmptyLine>No subfolder in {here.name}.{here.skipped > 0 ? ` ${here.skipped} hidden or linked folder${here.skipped === 1 ? ' is' : 's are'} not listed.` : ''}</EmptyLine> : null}
        {here !== undefined && here.entries.length > 0 ? (
          <VerticalStack
            elementRef={box}
            as="ul"
            aria-label={`Folders in ${here.path}`}
            gap="gap-0"
            role="list"
          >
            {here.entries.map((entry, index) => (
              <HorizontalStack
                key={entry.path}
                as="li"
                align="items-center"
                gap="gap-2"
              >
                <Tooltip content={entry.path}>
                  <ListRow
                    data={{ 'explorer-row': '' }}
                    disabled={disabled}
                    onClick={() => onPick(pickOf(entry))}
                    onDoubleClick={() => enter(entry)}
                    autoFocus={index === 0}
                  >
                    <FolderGlyph entry={entry} />
                    {entry.name}
                    <BranchBadge branch={entry.branch} />
                  </ListRow>
                </Tooltip>
                <IconButton size="icon-sm" aria-label={`Open ${entry.name}`} disabled={disabled} onClick={() => enter(entry)} icon="chevron-right" />
              </HorizontalStack>
            ))}
          </VerticalStack>
        ) : null}
        {here?.truncated === true ? <TruncatedLine limit={here.limit} /> : null}
      </VerticalStack>
    </VerticalStack>
  );
}
