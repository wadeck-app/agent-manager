import { ButtonAction, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { CappedRows } from '../body/CappedRows.js';
import { SubagentProgress } from './SubagentProgress.js';
import { byAttention, countStatuses, describeCounts, isStale, type KeepAge, type SubagentItem } from './subagentModel.js';
import type { SubagentContentProps } from './subagentTypes.js';

/**
 * Content (a): the headline with a progress bar and the counts, what needs the eye first (running, then failed, then idle) as rows, and the finished ones
 * folded into one "N finished" line that opens on demand (capped, with "Show more"). A failed or idle one whose last activity is older than `keep` folds
 * there too ("N finished, M older failed or idle"; its icon and colour stay on its row), unless it is selected. The counts of the headline keep counting them.
 * With a status filter other than All the rows are simply that status, whatever their age.
 */
export function SubagentSummary({ items, all, filtered, keep, ...rest }: SubagentContentProps & { filtered: boolean; keep: KeepAge }) {
  const counts = countStatuses(all);
  const [open, setOpen] = useState(false);
  const sorted = byAttention(items);
  // A selected row stays where it is: its status line is where the click is answered.
  const folded = (item: SubagentItem): boolean => item.status === 'finished' || (item.dto.agentId !== rest.selectedId && isStale(item, rest.now, keep));
  const attention = filtered ? sorted : sorted.filter((item) => !folded(item));
  const finished = filtered ? [] : sorted.filter(folded);
  const older = finished.filter((item) => item.status !== 'finished').length;
  // The selected sub-agent is never hidden in a closed fold: its row is where the status of the click is written.
  const expanded = open || finished.some((item) => item.dto.agentId === rest.selectedId);
  return (
    <VerticalStack gap="gap-2">
      <VerticalStack gap="gap-1.5" paddingX="sm" paddingY="sm">
        <SubagentProgress counts={counts} />
        <Text text={describeCounts(counts)} size="xs" tone="muted" />
      </VerticalStack>
      <VerticalStack as="ul" gap="gap-0.5" paddingX="sm">
        <CappedRows items={attention} {...rest} />
        {finished.length > 0 ? (
          <VerticalStack as="li">
            <ButtonAction
              label={foldLabel(finished.length - older, older)}
              variant="ghost"
              size="sm"
              ariaExpanded={expanded}
              onClick={() => setOpen(!open)}
              icon={expanded ? 'chevron-down' : 'chevron-right'}
            />
            {expanded ? (
              <VerticalStack as="ul" gap="gap-0.5">
                <CappedRows items={finished} {...rest} />
              </VerticalStack>
            ) : null}
          </VerticalStack>
        ) : null}
        {attention.length === 0 && finished.length === 0 ? <Text text="No sub-agent with this status." size="xs" tone="muted" /> : null}
      </VerticalStack>
    </VerticalStack>
  );
}

/** What the folded line holds, said as it is: "185 finished", "185 finished, 3 older failed or idle", or "3 older failed or idle". */
export function foldLabel(finished: number, older: number): string {
  const parts = [finished > 0 ? `${finished} finished` : '', older > 0 ? `${older} older failed or idle` : ''].filter((part) => part !== '');
  return parts.join(', ');
}
