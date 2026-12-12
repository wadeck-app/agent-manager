/**
 * @fork
 * @upstream ModeRadioItem
 * @lacks a radio item with two lines (name and hint) and a check mark icon for the current selection, integrated into the layout menu
 * @considered RadioGroup, ButtonAction
 */

import { Icon } from '@wadeck-app/dsl-ui';
import type { KeyboardEvent } from 'react';
import { FOCUS_RING } from '../commons/uiUtils.js';

export interface ModeRadioItemProps {
  id: string;
  iconName: string;
  name: string;
  hint: string;
  active: boolean;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export function ModeRadioItem({ id, iconName, name, hint, active, onClick, onKeyDown }: ModeRadioItemProps) {
  return (
    <button
      id={id}
      type="button"
      role="radio"
      aria-checked={active}
      tabIndex={active ? 0 : -1}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`flex min-h-10 items-center gap-2 px-2 py-1 ${FOCUS_RING}`}
    >
      <Icon name={iconName} size="sm" tone="muted" invisible />
      <span className="min-w-0 flex-1">
        <span data-mode-name="" className={`block ${active ? 'font-medium' : ''} text-content`}>
          {name}
        </span>
        <span data-mode-hint="" className="block text-xs text-muted">
          {hint}
        </span>
      </span>
      {active ? <Icon name="check" size="sm" invisible /> : null}
    </button>
  );
}
