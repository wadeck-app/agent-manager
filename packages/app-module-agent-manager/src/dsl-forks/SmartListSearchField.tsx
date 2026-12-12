/**
 * @fork
 * @upstream SearchField
 * @lacks a search input field with icon and hidden label for screen readers
 * @considered FieldText, SearchBar, Icon
 */

import { type KeyboardEvent } from 'react';
import { Icon } from '@wadeck-app/dsl-ui';
import { FIELD_BOX, FOCUS_RING } from '../commons/uiUtils.js';
import { BareInput } from './BareInput.js';

export interface SmartListSearchFieldProps {
  id: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

export function SmartListSearchField({ id, value, disabled, onChange, onKeyDown }: SmartListSearchFieldProps) {
  return (
    <>
      <label htmlFor={id} className="sr-only">
        Search the known projects
      </label>
      <Icon name="search" invisible size="sm" />
      <BareInput
        id={id}
        type="text"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Search your projects"
        autoComplete="off"
        spellCheck={false}
        className={`${FIELD_BOX} pl-7 pr-2 placeholder:text-muted ${FOCUS_RING}`}
      />
    </>
  );
}
