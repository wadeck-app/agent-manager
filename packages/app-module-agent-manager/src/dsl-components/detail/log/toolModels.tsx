import { ChevronDown, ChevronRight } from 'lucide-react';
import { HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { RowButton } from '../deps.js';
import { firstLine } from './format.js';
import { summariseGroup, type Row, type ToolCall } from './grouping.js';
import { MetaChips } from './MetaChips.js';
import type { OpenContext, RowModel } from './rowModelTypes.js';
import { LOG_META } from './sizes.js';
import { ToolBody, durationText } from './ToolBody.js';
import { ToolStatusIcon } from './ToolStatusIcon.js';
import { callChips, groupChips, groupTooltip, toolLabel } from './toolChips.js';

export function callModel(call: ToolCall): RowModel {
  const orphan = call.orphan === true;
  return {
    key: call.key,
    role: 'tool',
    icon: 'wrench',
    label: orphan ? 'Tool result' : toolLabel(call),
    summary: orphan ? firstLine(call.resultPreview ?? '') : call.inputSummary,
    tone: call.status === 'error' ? 'error' : 'normal',
    expandable: true,
    callId: call.id,
    ...(call.subagentId === undefined ? {} : { subagentId: call.subagentId }),
    ...(call.startedAt === undefined && call.finishedAt === undefined ? {} : { timestamp: call.startedAt ?? call.finishedAt ?? 0 }),
    trailing: (
      <HorizontalStack gap="gap-1.5">
        {orphan ? null : <MetaChips chips={callChips(call)} />}
        <Text text={durationText(call)} size="sm" tone="muted" data={{ tabular: 'true' }} />
        <ToolStatusIcon call={call} />
      </HorizontalStack>
    ),
    body: () => <ToolBody call={call} />,
  };
}

/** One line of a group: its own header and, when open, its body. */
function ToolLine({ call, context }: { call: ToolCall; context: OpenContext }) {
  const model = callModel(call);
  const open = context.isOpen(call.key);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <VerticalStack>
      <RowButton type="button" aria-expanded={open} onClick={() => context.toggle(call.key)}>
        <HorizontalStack gap="gap-2" align="items-center" fill>
          <Chevron size={16} aria-hidden={true} className="text-muted shrink-0" />
          <Text text={model.label} size="sm" weight="semibold" />
          <Text text={model.summary} size="sm" tone="muted" truncate maxWidth="2xs" />
          {model.trailing}
        </HorizontalStack>
      </RowButton>
      {open ? <VerticalStack padding="md">{model.body?.(context)}</VerticalStack> : null}
    </VerticalStack>
  );
}

export function describeGroup(row: Extract<Row, { type: 'group' }>): RowModel {
  const summary = summariseGroup(row.calls);
  const first = row.calls[0]!;
  const at = first.startedAt ?? first.timestamp;
  return {
    key: row.key,
    role: 'tool',
    icon: 'layers',
    label: `${summary.total} tool calls`,
    summary: summary.names,
    tone: summary.errors > 0 ? 'error' : 'normal',
    expandable: true,
    tooltip: groupTooltip(row.calls),
    ...(at === undefined ? {} : { timestamp: at }),
    trailing: (
      <HorizontalStack gap="gap-1.5">
        <MetaChips chips={groupChips(row.calls)} />
        {summary.errors > 0 ? <Text text={`${summary.errors} failed`} tone="danger" /> : null}
        {summary.running > 0 ? <ToolStatusIcon call={row.calls.find((call) => call.status === 'running') ?? first} /> : null}
      </HorizontalStack>
    ),
    body: (context) => (
      <VerticalStack>
        {row.calls.map((call) => (
          <ToolLine key={call.key} call={call} context={context} />
        ))}
      </VerticalStack>
    ),
  };
}
