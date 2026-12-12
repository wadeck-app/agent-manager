import type { MouseEvent, ReactNode } from 'react';
import { IconButton } from '@wadeck-app/dsl-ui';

export interface RowIconButtonProps {
  /** The accessible name (the tooltip is the caller's: a row already wraps its buttons in the page Tooltip). */
  label: string;
  icon: ReactNode;
  /** 'sm' for 28 px (icon-sm) or 'md' for 36 px (icon). Default sm. */
  size?: 'sm' | 'md';
  /** The click, after it was stopped from reaching the row under the button. The event is given to place a popup under the button. */
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  /** aria-haspopup attribute for menu buttons */
  'aria-haspopup'?: 'menu' | 'listbox' | 'dialog' | 'grid' | 'tree' | boolean;
  /** data-* test attributes */
  'data-row-menu-column'?: string;
}

/**
 * The icon button of a row: not a tab stop (the row is), no tooltip of its own (the page Tooltip wraps it),
 * and a click that never reaches the row under it. Uses dsl-ui IconButton with tooltip={false}.
 */
export function RowIconButton({ label, icon, size = 'sm', onClick, disabled, 'aria-haspopup': ariaHaspopup, 'data-row-menu-column': dataRowMenuColumn }: RowIconButtonProps) {
  const dslSize = size === 'md' ? 'icon' : 'icon-sm';
  return (
    <IconButton
      icon={icon}
      aria-label={label}
      tooltip={false}
      size={dslSize}
      variant="ghost"
      disabled={disabled}
      tabIndex={-1}
      data-row-icon-button=""
      aria-haspopup={ariaHaspopup}
      data-row-menu-column={dataRowMenuColumn}
      onClick={(event) => {
        event.stopPropagation();
        onClick(event as any);
      }}
    />
  );
}
