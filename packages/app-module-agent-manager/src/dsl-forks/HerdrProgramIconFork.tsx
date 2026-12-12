/**
 * @fork
 * @upstream Icon, Tooltip
 * @lacks dsl-ui asterisk icon (not in icon list); native span elements for icon wrapper and sr-only label; lucide-react SquareTerminal
 * @considered Icon, Tooltip
 */

import { Asterisk, SquareTerminal } from 'lucide-react';
import { Tooltip } from '@wadeck-app/dsl-ui';

export interface HerdrProgramIconForkProps {
  /** True for Claude Code (the asterisk mark), false for any other program (a terminal). */
  claude: boolean;
  /** The words of the tooltip and of the screen-reader label. */
  label: string;
}

/**
 * Program icon with tooltip wrapper.
 * Uses lucide-react for asterisk and square-terminal icons (not available in dsl-ui).
 * Wraps in native span for inline-flex and sr-only accessibility label.
 */
export function HerdrProgramIconFork({ claude, label: full }: HerdrProgramIconForkProps) {
  const IconComponent = claude ? Asterisk : SquareTerminal;

  return (
    <Tooltip content={full} side="left">
      <span className="inline-flex shrink-0">
        <IconComponent aria-hidden="true" className="h-4 w-4" />
        <span className="sr-only">{full}</span>
      </span>
    </Tooltip>
  );
}
