/**
 * @fork
 * @upstream PickerRowButton
 * @lacks a full-width picker row button holding an icon, an emphasised name and a muted tail, with a selected tint and a dimmed inactive state; ButtonAction takes no children and ListRow draws no picker geometry
 * @considered ButtonAction, ListRow, ChipButton
 */
import type { ReactNode } from 'react';
import { PICKER_ROW, PICKER_ROW_SELECTED } from '../commons/uiUtils.js';
import { RowButton } from './RowButton.js';

export interface SmartRowButtonProps {
  selected: boolean;
  inactive: boolean;
  onClick: () => void;
  /** The icon before the name. */
  glyph: ReactNode;
  /** The name, drawn medium weight. */
  name: ReactNode;
  /** Everything after the name (badge, path). */
  tail: ReactNode;
}

export function SmartRowButton({ selected, inactive, onClick, glyph, name, tail }: SmartRowButtonProps) {
  return (
    <RowButton
      data-tip-fill=""
      data-smart-row=""
      disabled={inactive}
      onClick={onClick}
      className={`${PICKER_ROW} min-w-0 flex-1 disabled:cursor-not-allowed disabled:opacity-60 ${selected ? PICKER_ROW_SELECTED : ''}`}
    >
      {glyph}
      <span className="shrink-0 font-medium">{name}</span>
      {tail}
    </RowButton>
  );
}
