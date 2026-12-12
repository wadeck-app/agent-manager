import type { ReactNode } from 'react';
import { Tooltip } from '@wadeck-app/dsl-ui';

/**
 * @fork
 * @upstream PickerOption
 * @lacks a listbox option with keyboard focus ring, selection highlighting, tabIndex management and tooltip
 * @considered Selectable (overlay-based, not flex alignment), DataTable (table cell, not list row)
 */

const PICKER_ROW = `flex min-h-am-row w-full items-center gap-1.5 px-2 py-0.5 text-left text-sm text-content hover:bg-muted-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`;
const PICKER_ROW_SELECTED = 'bg-primary-light';
const TIP_FILL = '!flex flex-[1_1_100%] min-w-0 max-w-full';

interface ColumnsPickerRowProps {
  selected: boolean;
  tabIndex: number;
  onClick: () => void;
  tooltipContent: string;
  children: ReactNode;
}

export function ColumnsPickerRow({
  selected,
  tabIndex,
  onClick,
  tooltipContent,
  children,
}: ColumnsPickerRowProps) {
  const content = (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={tabIndex}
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
