import { Tooltip } from '@wadeck-app/dsl-ui';
import { ChevronDown, ChevronRight, Folder, FolderOpen } from 'lucide-react';
import type { KeyboardEvent, ReactNode } from 'react';
import { agentId } from '../logic/states.js';
import type { FolderNode } from '../logic/tree.js';
import { FOCUS_RING } from '../ui/focusRing.js';
import { GroupHeaderName, groupHeaderBox, groupHeaderCount } from '../ui/groupHeaderLook.js';
import { GROUP_LOOK } from '../ui/groupLook.js';
import { TIP_FIT } from '../ui/tipWrap.js';
import { GroupSelectBox } from './GroupSelectBox.js';
import { RollupLight } from './RollupLight.js';

interface FolderNodeRowProps {
  node: FolderNode;
  open: boolean;
  /** The header takes the tab stop (nothing above it does). */
  tabbable: boolean;
  /** The look of the headers (the A/B question `groupHeader`). */
  headerStyle: Parameters<typeof groupHeaderBox>[0];
  onToggle: (open: boolean) => void;
  onKey: (event: KeyboardEvent<HTMLDivElement>) => void;
  /** The rows of the agents of the folder, drawn when it is open. */
  children: ReactNode;
}

/** A working directory of the workspace tree: its header (worst state of its agents) and, when open, its agents. */
export function FolderNodeRow({ node, open, tabbable, headerStyle, onToggle, onKey, children }: FolderNodeRowProps) {
  const Chevron = open ? ChevronDown : ChevronRight;
  const FolderIcon = open ? FolderOpen : Folder;
  return (
    <div role="none">
      <div
        role="treeitem"
        aria-level={1}
        aria-expanded={open}
        aria-selected={false}
        data-nav-item=""
        tabIndex={tabbable ? 0 : -1}
        onClick={() => onToggle(!open)}
        onKeyDown={onKey}
        className={`group flex cursor-pointer items-center gap-1.5 hover:bg-muted-bg ${groupHeaderBox(headerStyle, GROUP_LOOK.none.edge)} ${FOCUS_RING} focus-visible:ring-inset`}
      >
        {/* Selection mode only: the first item of the header, at the x of the boxes of the rows. */}
        <GroupSelectBox ids={node.sessions.map(agentId)} name={node.folder} />
        <Chevron aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted" />
        <FolderIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted" />
        <GroupHeaderName variant={headerStyle} text={node.folder} textClass={GROUP_LOOK.none.text} title={node.cwd} />
        <span className={groupHeaderCount(headerStyle)}>{node.sessions.length}</span>
        {node.disambiguation !== '' ? (
          <Tooltip className={TIP_FIT} content={node.disambiguation} describe={false}>
            <span data-tip-fit="" className="truncate text-xs text-muted">
              {node.disambiguation}
            </span>
          </Tooltip>
        ) : null}
        <span className="ml-auto flex shrink-0 items-center gap-1">
          <RollupLight state={node.rollup} subject="folder" />
        </span>
      </div>
      {open ? <div role="group">{children}</div> : null}
    </div>
  );
}
