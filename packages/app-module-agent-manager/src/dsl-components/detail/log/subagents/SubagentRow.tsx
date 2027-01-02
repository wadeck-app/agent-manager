import { HorizontalStack, Icon, ListRow, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { SubagentStatusIcon, STATUS_ICON } from './SubagentStatusIcon.js';
import { SubagentTip } from './SubagentTip.js';
import type { LocatePhase } from '../tools/useLocateCall.js';
import { elapsedMs, endedText, formatElapsed, idleText, lastActivityText, STATUS_LOOK, type SubagentItem } from './subagentModel.js';

/** Indent per nesting level (a step of the dsl-ui spacing scale, the deepest levels share the last one). */
const INDENT = [undefined, 3, 6, 8] as const;

export interface SubagentRowProps {
  item: SubagentItem;
  now: number;
  selected: boolean;
  /** What the log is doing for the selected row (searching for its call, showing it, could not find it); ignored on the others. */
  locate: LocatePhase;
  onSelect: (agentId: string) => void;
  /** Nesting is drawn only where the list keeps the tree order (the summary list). */
  nested?: boolean;
}

/** The words that say what the click did, on the selected row: persistent, next to the row, not a toast. */
function locateWords(phase: LocatePhase): { text: string; tone: 'muted' | 'info' | 'warning' | 'danger'; icon: string; busy: boolean } | undefined {
  switch (phase) {
    case 'searching':
      return { text: 'Looking for the call...', tone: 'muted', icon: 'loader-circle', busy: true };
    case 'found':
      return { text: 'Showing the call', tone: 'info', icon: 'eye', busy: false };
    case 'missing':
      return { text: 'Call not found', tone: 'warning', icon: 'circle-alert', busy: false };
    case 'error':
      return { text: 'Search failed', tone: 'danger', icon: 'circle-alert', busy: false };
    case 'idle':
      return undefined;
  }
}

/** One sub-agent: status icon (shape and colour), name, type and model, time worked (live while it runs). Clicking selects it and shows the call that started it in the log. */
export function SubagentRow({ item, now, selected, locate, onSelect, nested = false }: SubagentRowProps) {
  const look = STATUS_LOOK[item.status];
  const elapsed = elapsedMs(item, now);
  const words = selected ? locateWords(locate) : undefined;
  const { dto } = item;
  const detail = [dto.agentType, dto.model].filter(Boolean).join(' - ');
  const indent = nested ? INDENT[Math.min(item.depth, INDENT.length - 1)] : undefined;
  const statusTone = STATUS_ICON[item.status].tone;
  return (
    <VerticalStack as="li" {...(indent === undefined ? {} : { indent })}>
      <SubagentTip item={item} now={now}>
        <ListRow selected={selected} onClick={() => onSelect(dto.agentId)}>
          <HorizontalStack gap="gap-2" align="items-start" itemSizes={['auto', 'flex']}>
            <SubagentStatusIcon status={item.status} />
            <VerticalStack gap="gap-0.5">
              <HorizontalStack gap="gap-2" align="items-baseline" itemSizes={['flex', 'auto']}>
                <Text text={item.title} weight="medium" truncate />
                {elapsed !== undefined ? <Text text={item.status === 'idle' || item.status === 'failed' ? `ran ${formatElapsed(elapsed)}` : formatElapsed(elapsed)} size="xs" tone="muted" tabular wrap="never" /> : null}
              </HorizontalStack>
              <HorizontalStack wrap gapX="gap-1.5" align="items-center">
                <Text text={look.label} size="xs" tone={statusTone} />
                {item.status === 'active' && dto.lastActivityAt !== undefined ? <Text text={lastActivityText(dto.lastActivityAt, now)} size="xs" tone="muted" wrap="never" /> : null}
                {item.status === 'unknown' && dto.readError !== undefined ? <Text text={dto.readError} size="xs" tone="muted" wrap="words" /> : null}
                {item.status === 'failed' && dto.failureReason !== undefined ? <Text text={dto.failureReason} size="xs" tone="muted" wrap="words" /> : null}
                {item.status === 'failed' && (dto.endedAt ?? dto.lastActivityAt) !== undefined ? <Text text={endedText(dto.endedAt ?? dto.lastActivityAt ?? now, now)} size="xs" tone="muted" wrap="never" /> : null}
                {item.status === 'idle' && dto.lastActivityAt !== undefined ? <Text text={idleText(dto.lastActivityAt, now)} size="xs" tone="muted" wrap="words" /> : null}
                {detail !== '' ? <Text text={detail} size="xs" tone="muted" wrap="words" /> : null}
              </HorizontalStack>
              {words !== undefined ? (
                <HorizontalStack gap="gap-1" align="items-center">
                  <Icon name={words.icon} tone={words.tone} spin={words.busy} />
                  <Text text={words.text} size="xs" weight="medium" tone={words.tone} />
                </HorizontalStack>
              ) : null}
            </VerticalStack>
          </HorizontalStack>
        </ListRow>
      </SubagentTip>
    </VerticalStack>
  );
}
