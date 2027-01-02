import { Banner, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { SubagentRowNode } from './SubagentRowNode.js';
import { PendingButton } from '#dsl-components/ui/actions/PendingButton.js';
import { useSubagents } from '#dsl-components/data/useSubagents.js';

/** The sub-agents of an expanded session, loaded when the row opens. Their logs are not served: they are listed, not selectable. */
export function SubagentRows({ sessionId }: { sessionId: string }) {
  const { state, retry } = useSubagents(sessionId, true);
  if (state.status === 'loading') {
    return <Spinner size="sm" label="Loading the sub-agents" />;
  }
  if (state.status === 'failed') {
    return (
      <Banner variant="danger" action={<PendingButton icon="refresh-cw" label="Retry" onAction={retry} />}>
        {state.text}
      </Banner>
    );
  }
  return (
    <VerticalStack role="group">
      {state.note !== '' ? <Text text={state.note} tone="warning" size="xs" /> : null}
      {state.subagents.length === 0 && state.note === '' ? <Text text="No sub-agent files found for this session." tone="muted" size="xs" /> : null}
      {state.subagents.map((node) => (
        <SubagentRowNode key={node.agentId} node={node} depth={0} />
      ))}
    </VerticalStack>
  );
}
