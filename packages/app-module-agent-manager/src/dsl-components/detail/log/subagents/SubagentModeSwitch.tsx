import { SegmentedControl } from '@wadeck-app/dsl-ui';
import { SUBAGENTS_MODES, type SubagentsMode } from './subagentTypes.js';

const MODES: Record<SubagentsMode, { label: string; icon: string; hint: string }> = {
  summary: { label: 'Summary', icon: 'list-checks', hint: 'Progress and counts, what needs the eye first' },
  timeline: { label: 'Timeline', icon: 'chart-gantt', hint: 'One bar per sub-agent on a common time axis' },
};

/** The choice of what the panel shows (an alternative mode, remembered): icon buttons with their words, one chosen. */
export function SubagentModeSwitch({ mode, onMode }: { mode: SubagentsMode; onMode: (next: SubagentsMode) => void }) {
  return (
    <SegmentedControl
      ariaLabel="Sub-agents view"
      size="xs"
      value={mode}
      onChange={(value) => onMode(value as SubagentsMode)}
      options={SUBAGENTS_MODES.map((value) => ({ value, label: MODES[value].label, icon: MODES[value].icon, tooltip: MODES[value].hint }))}
    />
  );
}
