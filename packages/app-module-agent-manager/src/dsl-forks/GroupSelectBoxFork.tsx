/**
 * @fork
 * @upstream GroupSelectCheckbox
 * @lacks a styled checkbox wrapper that stops event propagation and positions the checkbox inline with specific dimensions
 * @considered Checkbox
 */
import { Checkbox } from '@wadeck-app/dsl-ui';
import React from 'react';

export interface GroupSelectBoxForkProps {
  indeterminate: boolean;
  disabled: boolean;
  checked: boolean;
  ariaLabel: string;
  onChange: () => void;
}

export const GroupSelectBoxFork = React.forwardRef<HTMLSpanElement, GroupSelectBoxForkProps>(
  ({ indeterminate, disabled, checked, ariaLabel, onChange }, ref) => (
    <span
      ref={ref}
      data-group-checkbox=""
      className="inline-flex h-7 shrink-0 items-center"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <Checkbox
        indeterminate={indeterminate}
        tabIndex={-1}
        disabled={disabled}
        aria-label={ariaLabel}
        checked={checked}
        onChange={onChange}
      />
    </span>
  ),
);

GroupSelectBoxFork.displayName = 'GroupSelectBoxFork';
