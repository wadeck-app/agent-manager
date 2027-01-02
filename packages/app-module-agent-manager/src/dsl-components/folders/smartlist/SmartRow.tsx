import { HorizontalStack, IconButton, ListRow, Text, Tooltip } from '@wadeck-app/dsl-ui';
import { pickOf, type FolderPick } from '#dsl-components/logic/forms/folderPicker.js';
import { Highlight } from '#dsl-components/lists/row/Highlight.js';
import { BranchBadge } from '../lines/BranchBadge.js';
import { FolderGlyph } from '../lines/FolderGlyph.js';
import { parentText, type SmartItem } from './smartListModel.js';

interface SmartRowProps {
  item: SmartItem;
  terms: readonly string[] | undefined;
  selected: boolean;
  isPinned: boolean;
  disabled: boolean;
  onPick: (pick: FolderPick) => void;
  onPin: (path: string) => void;
}

/** One folder of the smart list: the pick button and, beside it, the pin toggle. */
export function SmartRow({ item, terms, selected, isPinned, disabled, onPick, onPin }: SmartRowProps) {
  const dir = parentText(item.path);
  return (
    <HorizontalStack as="li" gap="gap-0.5" paddingX="sm" align="items-center" itemSizes={['flex', undefined]}>
      <Tooltip content={item.missing ? `${item.path} no longer exists` : item.path} shrinkable data-tip-fill="">
        <ListRow
          selected={selected}
          disabled={disabled || item.missing}
          disabledReason={item.missing ? 'This folder no longer exists' : 'Choosing a folder is off right now'}
          onClick={() => onPick(pickOf({ path: item.path, name: item.name, hasGit: item.hasGit, branch: item.branch }))}
          data={{ 'smart-row': true }}
        >
          <FolderGlyph entry={{ hasGit: item.hasGit, isLink: false }} />
          <Highlight text={item.name} terms={terms} />
          <BranchBadge branch={item.branch} />
          <Text text={item.missing ? 'no longer exists' : dir} tone="muted" size="xs" truncate />
        </ListRow>
      </Tooltip>
      <IconButton size="icon-sm" variant={isPinned ? 'neutral' : 'ghost'} icon="pin" aria-label={isPinned ? `Unpin ${item.name}` : `Pin ${item.name}`} aria-pressed={isPinned} disabled={disabled} onClick={() => onPin(item.path)} />
    </HorizontalStack>
  );
}
