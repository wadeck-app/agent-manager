import { Pin } from 'lucide-react';
import { IconButton, Tooltip } from '@wadeck-app/dsl-ui';
import { pickOf, type FolderPick } from '../logic/folderPicker.js';
import { Highlight } from '../lists/Highlight.js';
import { RowButton } from '../ui/RowButton.js';
import { TIP_FILL } from '../ui/tipWrap.js';
import { BranchBadge } from './BranchBadge.js';
import { FolderGlyph } from './FolderGlyph.js';
import { PICKER_ROW, PICKER_ROW_SELECTED } from './folderParts.js';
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
    <li className="flex items-center gap-0.5 pr-1">
      <Tooltip className={TIP_FILL} content={item.missing ? `${item.path} no longer exists` : item.path}>
        <RowButton
          data-tip-fill=""
          type="button"
          data-smart-row=""
          disabled={disabled || item.missing}
          onClick={() => onPick(pickOf({ path: item.path, name: item.name, hasGit: item.hasGit, branch: item.branch }))}
          className={`${PICKER_ROW} min-w-0 flex-1 disabled:cursor-not-allowed disabled:opacity-60 ${selected ? PICKER_ROW_SELECTED : ''}`}
        >
          <FolderGlyph entry={{ hasGit: item.hasGit, isLink: false }} />
          <span className="shrink-0 font-medium">
            <Highlight text={item.name} terms={terms} />
          </span>
          <BranchBadge branch={item.branch} />
          <span className="min-w-0 truncate text-xs text-muted">{item.missing ? 'no longer exists' : dir}</span>
        </RowButton>
      </Tooltip>
      <IconButton size="icon-sm" variant={isPinned ? 'neutral' : 'ghost'} icon={<Pin aria-hidden="true" className={`h-4 w-4 ${isPinned ? 'fill-current' : ''}`} />} aria-label={isPinned ? `Unpin ${item.name}` : `Pin ${item.name}`} aria-pressed={isPinned} disabled={disabled} onClick={() => onPin(item.path)} />
    </li>
  );
}
