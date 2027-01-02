import { HorizontalStack, Icon, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import type { SubagentDto } from '#dsl-components/shared.js';
import { StatusColumn } from '#dsl-components/ui/marks/StatusColumn.js';
import { InlineSecondary } from '../row/RowSecondary.js';

const INDENT = [0, 1, 2] as const;

export function SubagentRowNode({ node, depth }: { node: SubagentDto; depth: number }) {
  const label = node.name ?? node.description ?? node.agentType ?? node.agentId;
  const finishIcon = node.finished ? 'circle-check' : 'circle-dot';
  // The agent type is the secondary text of the row.
  const type = node.agentType !== undefined && node.agentType !== label ? node.agentType : undefined;
  const indentValue = INDENT[Math.min(depth, INDENT.length - 1)] || undefined;
  return (
    <VerticalStack role="treeitem" ariaLevel={depth + 3} ariaSelected={false} indent={indentValue}>
        <HorizontalStack gap="gap-1.5" paddingY="sm" paddingX="sm" align="items-center">
          <Icon name="bot" size="sm" tone="muted" />
          <Tooltip fill content={node.description ?? label} describe={false}>
            <HorizontalStack gap="gap-2" align="items-center">
              <Text text={label} size="xs" truncate />
              {type === undefined ? null : <InlineSecondary textClass="">{type}</InlineSecondary>}
            </HorizontalStack>
          </Tooltip>
          <StatusColumn>
            <Icon name={finishIcon} size="xs" label={node.finished ? 'Finished' : 'Not marked finished'} tone={node.finished ? 'success' : 'muted'} />
          </StatusColumn>
        </HorizontalStack>
        {node.children.map((child) => (
          <SubagentRowNode key={child.agentId} node={child} depth={depth + 1} />
        ))}
      </VerticalStack>
  );
}
