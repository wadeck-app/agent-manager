import { Icon, Text } from '@wadeck-app/dsl-ui';
import type { KeyboardEvent, ReactNode } from 'react';
import { agentId } from '#dsl-components/logic/states.js';
import type { FolderNode } from '#dsl-components/logic/list/tree.js';
import { GroupHeaderName, groupHeaderBox } from '#dsl-components/ui/marks/groupHeaderLook.js';
import { GROUP_LOOK } from '#dsl-components/ui/marks/groupLook.js';
import { GroupSelectBox } from '../custom/GroupSelectBox.js';
import { RollupLight } from '../row/RollupLight.js';
import { FolderNodeRow as FolderNodeRowFork } from '#dsl-forks/FolderNodeRow.js';

interface FolderNodeRowProps {
  node: FolderNode;
  open: boolean;
  /** The header takes the tab stop (nothing above it does). */
  tabbable: boolean;
  /** The look of the headers (the A/B question `groupHeader`). */
  headerStyle: 'herdr' | 'bar' | 'pill';
  onToggle: (open: boolean) => void;
  onKey: (event: KeyboardEvent<HTMLDivElement>) => void;
  /** The rows of the agents of the folder, drawn when it is open. */
  children: ReactNode;
}

/** A working directory of the workspace tree: its header (worst state of its agents) and, when open, its agents. */
export function FolderNodeRow({ node, open, tabbable, headerStyle, onToggle, onKey, children }: FolderNodeRowProps) {
  const chevronIcon = open ? 'chevron-down' : 'chevron-right';
  const folderIcon = open ? 'folder-open' : 'folder';
  const headerClassName = groupHeaderBox(headerStyle, GROUP_LOOK.none.edge);

  const headerContent = (
    <>
      {/* A folder of another machine has nothing to tick: its agents are read-only here. */}
      <GroupSelectBox ids={node.machine === undefined ? node.sessions.map(agentId) : []} name={node.folder} />
      <Icon name={chevronIcon} size="sm" />
      <Icon name={folderIcon} size="sm" />
      <GroupHeaderName variant={headerStyle} text={node.folder} textClass={GROUP_LOOK.none.text} title={node.cwd} />
      <Text text={node.sessions.length.toString()} tone="muted" size={headerStyle === 'bar' ? 'sm' : 'xs'} tabular weight={headerStyle === 'bar' ? 'medium' : undefined} />
    </>
  );

  const actions = <RollupLight state={node.rollup} subject="folder" />;

  return (
    <FolderNodeRowFork
      tabbable={tabbable}
      headerClassName={headerClassName}
      expanded={open}
      onClick={() => onToggle(!open)}
      onKeyDown={onKey}
      disambiguationText={node.disambiguation !== '' ? node.disambiguation : undefined}
      actions={actions}
      bodyContent={children}
    >
      {headerContent}
    </FolderNodeRowFork>
  );
}
