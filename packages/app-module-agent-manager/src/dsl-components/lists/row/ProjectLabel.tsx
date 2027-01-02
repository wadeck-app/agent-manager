import { HorizontalStack } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { sessionName } from '../common.js';
import { isQuietRow, nameClasses } from '#dsl-components/logic/list/rowLook.js';
import { Highlight } from './Highlight.js';
import { useRowLook } from './RowLookContext.js';
import { InlineSecondary } from './RowSecondary.js';
import { RowTip } from './RowTip.js';
import { ProjectLabelFork } from '#dsl-forks/ProjectLabelFork.js';

/**
 * Folder in bold, session name muted: the herdr reading order. Long text is cut with an ellipsis and the full text is in the tooltip. The two are separated by
 * colour and a gap only (lists/row/RowSecondary.tsx).
 * `terms` (the free words of a search) light up the letters that matched.
 */
export function ProjectLabel({ session, selected, terms, line = '' }: { session: AgentRow; selected: boolean; terms?: readonly string[]; line?: string }) {
  const strong = nameClasses(useRowLook(), selected, isQuietRow(session, selected), 'strong');
  const name = sessionName(session);
  return (
    <RowTip session={session} line={line}>
      <ProjectLabelFork
        strong={strong}
        folder={<Highlight text={session.folder} terms={terms} />}
        secondary={
          name !== '' ? (
            <InlineSecondary textClass="">
              <Highlight text={name} terms={terms} />
            </InlineSecondary>
          ) : null
        }
      />
    </RowTip>
  );
}
