import { ChevronDown, ChevronRight, Layers, Wrench } from 'lucide-react';
import { RowButton } from '../deps.js';
import { firstLine } from './format.js';
import { summariseGroup, type Row, type ToolCall } from './grouping.js';
import { MetaChips } from './MetaChips.js';
import type { OpenContext, RowModel } from './rowModelTypes.js';
import { LOG_ICON, LOG_META, LOG_MONO } from './sizes.js';
import { ToolBody, durationText } from './ToolBody.js';
import { ToolStatusIcon } from './ToolStatusIcon.js';
import { callChips, groupChips, groupTooltip, toolLabel } from './toolChips.js';

const TOOL_LINE_BUTTON = 'flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-muted-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

export function callModel(call: ToolCall): RowModel {
  const orphan = call.orphan === true;
  return {
    key: call.key,
    role: 'tool',
    icon: Wrench,
    iconClass: 'text-muted',
    label: orphan ? 'Tool result' : toolLabel(call),
    summary: orphan ? firstLine(call.resultPreview ?? '') : call.inputSummary,
    tone: call.status === 'error' ? 'error' : 'normal',
    expandable: true,
    callId: call.id,
    ...(call.subagentId === undefined ? {} : { subagentId: call.subagentId }),
    ...(call.startedAt === undefined && call.finishedAt === undefined ? {} : { timestamp: call.startedAt ?? call.finishedAt ?? 0 }),
    trailing: (
      <span className="inline-flex items-center gap-1.5">
        {orphan ? null : <MetaChips chips={callChips(call)} />}
        <span className={`${LOG_META} tabular-nums text-muted`}>{durationText(call)}</span>
        <ToolStatusIcon call={call} />
      </span>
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
    <div className="flex flex-col">
      <RowButton type="button" aria-expanded={open} onClick={() => context.toggle(call.key)} className={TOOL_LINE_BUTTON}>
        <Chevron aria-hidden="true" className={`${LOG_ICON} text-muted`} />
        <span className="shrink-0 text-sm font-medium">{model.label}</span>
        <span className={`min-w-0 flex-1 truncate ${LOG_MONO} text-muted`}>{model.summary}</span>
        {model.trailing}
      </RowButton>
      {open ? <div className="ml-6 mt-1 mb-1">{model.body?.(context)}</div> : null}
    </div>
  );
}

export function describeGroup(row: Extract<Row, { type: 'group' }>): RowModel {
  const summary = summariseGroup(row.calls);
  const first = row.calls[0]!;
  const at = first.startedAt ?? first.timestamp;
  return {
    key: row.key,
    role: 'tool',
    icon: Layers,
    iconClass: 'text-muted',
    label: `${summary.total} tool calls`,
    summary: summary.names,
    tone: summary.errors > 0 ? 'error' : 'normal',
    expandable: true,
    tooltip: groupTooltip(row.calls),
    ...(at === undefined ? {} : { timestamp: at }),
    trailing: (
      <span className={`inline-flex items-center gap-1.5 ${LOG_META} text-muted`}>
        <MetaChips chips={groupChips(row.calls)} />
        {summary.errors > 0 ? <span className="text-hue-red">{summary.errors} failed</span> : null}
        {summary.running > 0 ? <ToolStatusIcon call={row.calls.find((call) => call.status === 'running') ?? first} /> : null}
      </span>
    ),
    body: (context) => (
      <div className="flex flex-col">
        {row.calls.map((call) => (
          <ToolLine key={call.key} call={call} context={context} />
        ))}
      </div>
    ),
  };
}
