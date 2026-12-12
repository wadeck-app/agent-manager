import type { ReactNode } from 'react';
import { Tooltip } from '@wadeck-app/dsl-ui';

/**
 * @fork
 * @upstream PickerOption
 * @lacks a listbox option with keyboard focus ring, selection highlighting, tabIndex management, tooltip and focus-preserving click handling
 * @considered Selectable, DataTable, ColumnsPickerRow (tabIndex instead of onMouseDown)
 */

const PICKER_ROW = `flex min-h-am-row w-full items-center gap-1.5 px-2 py-0.5 text-left text-sm text-content hover:bg-muted-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`;
const PICKER_ROW_SELECTED = 'bg-primary-light';
const TIP_FILL = '!flex flex-[1_1_100%] min-w-0 max-w-full';

interface PaletteOptionRowProps {
  id: string;
  selected: boolean;
  onMouseDown: (event: React.MouseEvent<HTMLDivElement>) => void;
  onClick: () => void;
  tooltipContent: string;
  children: ReactNode;
}

export function PaletteOptionRow({
  id,
  selected,
  onMouseDown,
  onClick,
  tooltipContent,
  children,
}: PaletteOptionRowProps) {
  const content = (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      // The input keeps the focus: a click picks without taking it away.
      onMouseDown={onMouseDown}
      onClick={onClick}
      className={`${PICKER_ROW} cursor-pointer ${selected ? PICKER_ROW_SELECTED : ''}`}
    >
      {children}
    </div>
  );

  return (
    <Tooltip className={TIP_FILL} content={tooltipContent}>
      {content}
    </Tooltip>
  );
}
