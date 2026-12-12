/**
 * @fork
 * @upstream TreeItemNode
 * @lacks VerticalStack that accepts aria-level and aria-selected for tree semantics
 * @considered VerticalStack
 */

import { VerticalStack, type VerticalStackProps } from '@wadeck-app/dsl-ui';

interface SubagentTreeItemNodeProps extends Omit<VerticalStackProps, 'as' | 'role'> {
  level: number;
}

export function SubagentTreeItemNode({ level, children, ...props }: SubagentTreeItemNodeProps) {
  return (
    <div role="treeitem" aria-level={level} aria-selected={false}>
      <VerticalStack {...props}>{children}</VerticalStack>
    </div>
  );
}
