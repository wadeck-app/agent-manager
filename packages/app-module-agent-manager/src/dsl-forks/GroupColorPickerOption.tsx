/**
 * @fork
 * @upstream ChipButton
 * @lacks 'a radio-style color picker option with a dot swatch, label text, and selected indicator icon all in a styled bordered row button'
 * @considered ChipButton, ColorPicker
 */

import type { ReactNode } from 'react';
import { FOCUS_RING } from '../commons/uiUtils.js';

export interface GroupColorPickerOptionProps {
  selected: boolean;
  onClick: () => void;
  dotClassName: string;
  label: string;
  icon?: ReactNode;
}

/** Native row button for group color selection with dot swatch, label, and optional icon. */
export function GroupColorPickerOption({ selected, onClick, dotClassName, label, icon }: GroupColorPickerOptionProps) {
  const baseClasses = 'inline-flex h-am-hit items-center gap-1.5 rounded border px-2 text-sm text-content';
  const stateClasses = selected ? 'border-primary bg-primary-light' : 'border-border hover:bg-muted-bg';

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`${FOCUS_RING} ${baseClasses} ${stateClasses}`.trim()}
    >
      <span aria-hidden="true" className={`inline-block h-am-dot w-am-dot rounded-full ${dotClassName}`} />
      {label}
      {icon}
    </button>
  );
}
