/**
 * @fork
 * @upstream FlexRowWithTruncation
 * @lacks truncation at 65% and conditional wrapping of secondary text via native className
 * @considered HorizontalStack, VerticalStack
 */

import type { AgentRow } from '../dsl-components/data/types.js';
import { Highlight } from '../dsl-components/lists/Highlight.js';
import { InlineSecondary } from '../dsl-components/lists/RowSecondary.js';
import { sessionName } from '../dsl-components/lists/common.js';

export function ProjectLabelFork({
  className,
  strong,
  session,
  name,
  terms,
}: {
  className: string;
  strong: string;
  session: AgentRow;
  name: string;
  terms?: readonly string[];
}) {
  return (
    <span data-tip-fill="" className={`flex min-w-0 items-center gap-2 ${className}`}>
      <span className={`max-w-[65%] shrink-0 truncate ${strong}`}>
        <Highlight text={session.folder} terms={terms} />
      </span>
      {name !== '' ? (
        <InlineSecondary textClass="">
          <Highlight text={name} terms={terms} />
        </InlineSecondary>
      ) : null}
    </span>
  );
}
