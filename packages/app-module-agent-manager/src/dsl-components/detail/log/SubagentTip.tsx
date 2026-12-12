import { Text, Tooltip, useDateFormat } from '@wadeck-app/dsl-ui';
import type { ReactElement } from 'react';
import { subagentFacts } from './subagentFacts.js';
import type { SubagentItem } from './subagentModel.js';

/**
 * The hover and focus card of a sub-agent, the dsl-ui Tooltip with labelled rows (its `rows`): name, type, model, status with its reason, times, tokens, cost, context. A row that has
 * no value says "Not available" and why. A live value (duration of a running one) is a text node that changes in place: the card is never remounted, so it does not flicker.
 *
 * The card has a fixed dark surface in both themes: the values keep the colour of the card (`tone: inherit`), never the page's semantic text colours, unreadable on it.
 * A missing value is slanted instead of dimmed. The row with the clickable button is the trigger: the wrapper of the Tooltip may shrink inside the list (`shrinkable`).
 */
export function SubagentTip({ item, now, children }: { item: SubagentItem; now: number; children: ReactElement }) {
  const formatter = useDateFormat();
  // "26 Nov, 10:42:07" in the locale of the app.
  const clock = (at: number): string => formatter.intl({ month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(at);
  const rows = subagentFacts(item, now, clock).map((fact) => ({
    label: fact.label,
    value: (
      <>
        <Text text={fact.value} tone="inherit" {...(fact.missing === true ? {} : { weight: 'medium' as const })} italic={fact.missing === true} tabular block data={{ 'subagent-fact': true }} />
        {fact.note === undefined ? null : <Text text={fact.note} tone="inherit" italic={fact.missing === true} block />}
      </>
    ),
  }));
  return (
    <Tooltip side="left" shrinkable rows={rows} maxWidth="sm">
      {children}
    </Tooltip>
  );
}
