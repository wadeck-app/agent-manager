/**
 * @fork
 * @upstream FolderField
 * @lacks a styled text input for folder paths with error state handling and monospace font
 * @considered FieldText, BareInput
 */

import { forwardRef, type ComponentProps } from 'react';
import { FIELD_BOX, FOCUS_RING } from '../commons/uiUtils.js';
import { BareInput } from '../commons/uiUtils.js';

export interface FolderFieldProps extends ComponentProps<'input'> {
  invalid: boolean;
}

export const FolderField = forwardRef<HTMLInputElement, FolderFieldProps>(
  ({ invalid, className, ...rest }, ref) => {
    const fieldClass = `${FIELD_BOX} px-2.5 placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING} font-mono ${invalid ? 'border-danger' : ''}`;
    return <BareInput ref={ref} {...rest} className={fieldClass} />;
  }
);

FolderField.displayName = 'FolderField';
