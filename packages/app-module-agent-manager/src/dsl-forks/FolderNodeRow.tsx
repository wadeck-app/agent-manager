/**
 * @fork
 * @upstream FolderGroupItem
 * @lacks a styled tree item header with flex alignment, hover background, focus ring, and conditional disambiguation tooltip span
 * @considered TreeRow (simpler tree item without the compound header layout and conditional tooltip)
 */

import { Icon, Tooltip } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';

const HEADER = 'group flex cursor-pointer items-center gap-1.5 hover:bg-muted-bg focus-visible:ring-inset';
const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';
const DISAMBIGUATION = 'truncate text-xs text-muted';
const ACTIONS_CONTAINER = 'ml-auto flex shrink-0 items-center gap-1';
const TIP_FIT = 'pointer-events-none max-h-screen max-w-96 break-words';

interface FolderNodeRowProps {
  tabbable: boolean;
  headerClassName: string;
  expanded: boolean;
  onClick: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  disambiguationText?: string;
  children: ReactNode;
  actions: ReactNode;
  bodyContent: ReactNode;
}

export function FolderNodeRow({
  tabbable,
  headerClassName,
  expanded,
  onClick,
  onKeyDown,
  disambiguationText,
  children,
  actions,
  bodyContent,
}: FolderNodeRowProps) {
  return (
    <div role="none">
      <div
        role="treeitem"
        aria-level={1}
        aria-expanded={expanded}
        aria-selected={false}
        data-nav-item=""
        tabIndex={tabbable ? 0 : -1}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className={`${HEADER} ${headerClassName} ${FOCUS_RING}`}
      >
        {children}
        {disambiguationText ? (
          <Tooltip className={TIP_FIT} content={disambiguationText} describe={false}>
            <span data-tip-fit="" className={DISAMBIGUATION}>
              {disambiguationText}
            </span>
          </Tooltip>
        ) : null}
        <span className={ACTIONS_CONTAINER}>{actions}</span>
      </div>
      {expanded ? <div role="group">{bodyContent}</div> : null}
    </div>
  );
}
