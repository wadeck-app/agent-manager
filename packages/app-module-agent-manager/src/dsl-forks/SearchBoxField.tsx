/**
 * @fork
 * @upstream SearchField
 * @lacks a search input with counter positioning, tooltip wrapper with flex-basis trick, and warning box styling for validation problems
 * @considered FieldText, SearchBar, Icon, IconButton
 */

import { type KeyboardEvent, forwardRef } from 'react';
import { Icon, IconButton } from '@wadeck-app/dsl-ui';
import { FOCUS_RING, TIP_FILL } from '../commons/uiUtils.js';
import { BareInput } from './BareInput.js';

export interface SearchBoxFieldProps {
  text: string;
  onText: (text: string) => void;
  shown: number;
  total: number;
  problems: readonly string[];
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onBlur: () => void;
  problemsId: string;
  compact?: boolean;
  placeholder: string;
}

export const SearchBoxField = forwardRef<HTMLInputElement, SearchBoxFieldProps>(
  (
    {
      text,
      onText,
      shown,
      total,
      problems,
      onKeyDown,
      onBlur,
      problemsId,
      compact = false,
      placeholder,
    },
    ref
  ) => {
    return (
      <>
        <div className={compact ? 'relative order-last flex min-w-0 basis-full' : 'relative flex min-w-40 max-w-lg flex-1'}>
          <Icon name="search" invisible size="sm" />
          <div className={TIP_FILL}>
            <BareInput
              ref={ref}
              data-tip-fill=""
              data-agent-search=""
              data-surface-level="2"
              type="text"
              aria-label="Search agents"
              aria-describedby={problems.length > 0 ? problemsId : undefined}
              aria-invalid={problems.length > 0}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck={false}
              value={text}
              onChange={(event) => onText(event.target.value)}
              onKeyDown={onKeyDown}
              onBlur={onBlur}
              className={`h-[1.375rem] w-full rounded border pl-8 text-xs text-content placeholder:text-muted ${text === '' ? 'pr-2' : 'pr-24'} ${problems.length > 0 ? 'border-warning' : 'border-border'} ${FOCUS_RING}`}
              title="Search by name, folder, path or last activity. Filters: state:done, project:shop, !state:idle. Press / to focus."
            />
          </div>
          {text !== '' ? (
            <span className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
              <span role="status" className="text-xs tabular-nums text-muted">
                {shown} of {total}
              </span>
              <IconButton size="icon-xs" aria-label="Clear the search box" onClick={() => onText('')} icon="x" />
            </span>
          ) : null}
        </div>
        {problems.length > 0 ? (
          <p id={problemsId} role="status" className="absolute left-0 top-full z-20 mt-1 rounded border border-warning bg-warning-bg px-2 py-1 text-xs text-warning-text shadow">
            {problems.join('. ')}
          </p>
        ) : null}
      </>
    );
  }
);

SearchBoxField.displayName = 'SearchBoxField';
