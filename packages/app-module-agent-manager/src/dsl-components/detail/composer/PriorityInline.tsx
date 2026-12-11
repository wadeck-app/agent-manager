import { BoltToggle } from './BoltToggle.js';
import { IconPair } from './IconPair.js';
import type { PriorityPartProps } from './priorityParts.js';
import type { PriorityVariant } from './priorityVariants.js';
import { QuietLabel } from './QuietLabel.js';
import { SplitMenu } from './SplitMenu.js';

export interface PriorityInlineProps extends PriorityPartProps {
  variant: Exclude<PriorityVariant, 'current' | 'shortcut'>;
}

/** The control of the variants that sit in the row of the field (V1, V2, V3, V5); V0 keeps its own line and V4 has no control. */
export function PriorityInline({ variant, ...rest }: PriorityInlineProps) {
  switch (variant) {
    case 'split':
      return <SplitMenu {...rest} />;
    case 'bolt':
      return <BoltToggle {...rest} />;
    case 'label':
      return <QuietLabel {...rest} />;
    case 'pair':
      return <IconPair {...rest} />;
  }
}
