import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { useFolderRecent, useFolderSearch } from '#dsl-components/data/useFolders.js';
import { readFavorites, saveFavorites, samePath, toggleFavorite, type FolderPick } from '#dsl-components/logic/forms/folderPicker.js';
import { Banner, FieldText, Icon, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { EmptyLine } from '../lines/EmptyLine.js';
import { FailedLine } from '../lines/FailedLine.js';
import { LoadingLine } from '../lines/LoadingLine.js';
import { SmartRow } from './SmartRow.js';
import { buildKnown, itemOf as knownItem, type SmartItem } from './smartListModel.js';
import { SearchPanelAndField } from '#dsl-forks/SearchResultsPanel.js';

export interface SmartListProps {
  value: string;
  onPick: (pick: FolderPick) => void;
  disabled: boolean;
}

/**
 * V3, the smart list: the folders you pinned, then the ones you used recently (no section titles: the filled pin on the right of a row tells it is pinned, the outlined one that it is not); typing searches the known projects (recent folders and the folders at depth 1 and 2
 * of the browsable roots) with a fuzzy match. No browsing: the common case is to start again where you already work. The star pins a folder: pins are kept in this
 * browser (localStorage `agent-manager.launch-favorites.v1`), not on the server. Down from the search box enters the list, Up and Down walk it, Enter picks.
 */
export function FolderSmartList({ value, onPick, disabled }: SmartListProps) {
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState(readFavorites);
  const [note, setNote] = useState(favorites.problem);
  const recent = useFolderRecent();
  const search = useFolderSearch(query.trim() === '' ? undefined : query.trim());
  const searchId = useId();
  const pinned = favorites.folders;
  const [enterWaits, setEnterWaits] = useState(false);
  // The answer on screen is the one for what is in the box (an older answer stays on screen for a moment while the next is asked).
  const fresh = search?.status === 'ready' && search.value.query === query.trim();
  useEffect(() => {
    if (enterWaits && (fresh || search?.status === 'failed')) {
      setEnterWaits(false);
      if (fresh) {
        rows()[0]?.click();
      }
    }
  });

  // What is known about a folder, from whichever answer mentions it first: a pin has only a path.
  const known = useMemo(() => buildKnown(recent.state.status === 'ready' ? recent.state.value.folders : [], search), [recent.state, search]);

  const itemOf = (path: string): SmartItem => knownItem(known, path);

  const pin = (path: string): void => {
    const next = toggleFavorite(pinned, path);
    if (next.problem !== '') {
      setNote(next.problem);
      return;
    }
    setFavorites({ folders: next.folders, problem: '' });
    setNote(saveFavorites(next.folders));
  };

  const rows = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[data-smart-row]'));

  const onRowKeys = (event: KeyboardEvent<HTMLDivElement>): void => {
    const list = rows();
    const at = list.findIndex((row) => row === document.activeElement);
    if (at < 0) {
      return;
    }
    if (event.key === 'ArrowDown') {
      list[Math.min(at + 1, list.length - 1)]?.focus();
    } else if (event.key === 'ArrowUp') {
      if (at === 0) {
        document.getElementById(searchId)?.focus();
      } else {
        list[at - 1]?.focus();
      }
    } else {
      return;
    }
    event.preventDefault();
  };

  const onSearchKeys = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown') {
      rows()[0]?.focus();
      event.preventDefault();
    } else if (event.key === 'Enter') {
      // Enter in the search box picks the first folder (it must never submit the dialog: that would launch). While the answer for what was typed is still on its way,
      // the Enter waits for it (the list says "Searching...").
      event.preventDefault();
      if (search === undefined || fresh) {
        rows()[0]?.click();
      } else {
        setEnterWaits(true);
      }
    }
  };

  const renderItem = (item: SmartItem, terms: readonly string[] | undefined) => (
    <SmartRow key={item.path} item={item} terms={terms} selected={samePath(value, item.path)} isPinned={pinned.some((path) => samePath(path, item.path))} disabled={disabled} onPick={onPick} onPin={pin} />
  );

  const searching = search !== undefined;
  const pinnedItems = pinned.map(itemOf);
  const recentItems = recent.state.status === 'ready' ? recent.state.value.folders.filter((folder) => !pinned.some((path) => samePath(path, folder.path))).map((folder) => itemOf(folder.path)) : [];
  const terms = searching ? query.trim().split(/\s+/) : undefined;
  const warnings = [...(recent.state.status === 'ready' ? recent.state.value.warnings : []), ...(search?.status === 'ready' ? search.value.warnings : [])];

  const searchField = (
    <FieldText
      id={searchId}
      label="Search the known projects"
      hideLabel
      size="sm"
      icon={<Icon name="search" size="sm" />}
      placeholder="Search your projects"
      spellCheck={false}
      autoComplete="off"
      value={query}
      disabled={disabled}
      onChange={setQuery}
      onKeyDown={onSearchKeys}
    />
  );

  return (
    <VerticalStack gap="gap-1.5" data-folder-picker="smart">
      <SearchPanelAndField searchFieldChildren={searchField} onKeyDown={onRowKeys}>
        {searching ? (
          <>
            {search.status === 'loading' ? <LoadingLine what="Searching..." /> : null}
            {search.status === 'failed' ? <FailedLine text={search.text} /> : null}
            {search.status === 'ready' && search.value.results.length === 0 ? (
              <EmptyLine>No known project matches &quot;{query.trim()}&quot;. Type the full path in the Folder field, or add the folder that holds your projects with: agent-manager launch-roots add &lt;path&gt;</EmptyLine>
            ) : null}
            {search.status === 'ready' && search.value.results.length > 0 ? (
              <VerticalStack as="ul" ariaLabel="Search results" gap="gap-0">{search.value.results.map((result) => renderItem(itemOf(result.path), terms))}</VerticalStack>
            ) : null}
            {search.status === 'ready' && search.value.truncated ? (
              <Text text="More folders match: type more of the name to narrow the list." tone="muted" size="xs" data-truncated="" />
            ) : null}
          </>
        ) : (
          <>
            {pinnedItems.length > 0 ? (
              <VerticalStack as="ul" ariaLabel="Pinned folders" gap="gap-0">{pinnedItems.map((item) => renderItem(item, undefined))}</VerticalStack>
            ) : null}
            {recent.state.status === 'loading' ? <LoadingLine what="Reading your recent folders..." /> : null}
            {recent.state.status === 'failed' ? <FailedLine text={recent.state.text} onRetry={recent.retry} /> : null}
            {recentItems.length > 0 ? (
              <VerticalStack as="ul" ariaLabel="Recent folders" gap="gap-0">{recentItems.map((item) => renderItem(item, undefined))}</VerticalStack>
            ) : null}
            {recent.state.status === 'ready' && pinnedItems.length === 0 && recentItems.length === 0 ? (
              <EmptyLine>No recent folder yet. Type to search your projects, or type the path in the Folder field. The star pins a folder here.</EmptyLine>
            ) : null}
          </>
        )}
      </SearchPanelAndField>
      {note !== '' ? <Banner variant="warning">{note}</Banner> : null}
      {warnings.map((warning) => (
        <Banner key={warning} variant="warning">
          {warning}
        </Banner>
      ))}
    </VerticalStack>
  );
}
