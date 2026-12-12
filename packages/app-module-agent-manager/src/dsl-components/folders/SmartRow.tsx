import { HorizontalStack, IconButton, Text, Tooltip } from '@wadeck-app/dsl-ui';
import { pickOf, type FolderPick } from '../logic/folderPicker.js';
import { Highlight } from '../lists/Highlight.js';
import { SmartRowButton } from '../../dsl-forks/SmartRowButton.js';
import { BranchBadge } from './BranchBadge.js';
import { FolderGlyph } from './FolderGlyph.js';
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
    <HorizontalStack as="li" gap="gap-0.5" paddingX="sm" align="items-center">
      <Tooltip content={item.missing ? `${item.path} no longer exists` : item.path} shrinkable>
        <SmartRowButton
          inactive={disabled || item.missing}
          selected={selected}
          onClick={() => onPick(pickOf({ path: item.path, name: item.name, hasGit: item.hasGit, branch: item.branch }))}
          glyph={<FolderGlyph entry={{ hasGit: item.hasGit, isLink: false }} />}
          name={<Highlight text={item.name} terms={terms} />}
          tail={
            <>
              <BranchBadge branch={item.branch} />
              <Text text={item.missing ? 'no longer exists' : dir} tone="muted" size="xs" truncate />
            </>
          }
        />
      </Tooltip>
      <IconButton size="icon-sm" variant={isPinned ? 'neutral' : 'ghost'} icon={isPinned ? 'star' : 'star'} aria-label={isPinned ? `Unpin ${item.name}` : `Pin ${item.name}`} aria-pressed={isPinned} disabled={disabled} onClick={() => onPin(item.path)} />
    </HorizontalStack>
  );
}
