import type { HTMLAttributes, ReactNode } from 'react';
import { Badge } from '@wadeck-app/dsl-ui';
import { ChipFallback, type ChipVariant, type ChipSize } from '../../dsl-forks/ChipFallback.js';

export type { ChipVariant, ChipSize } from '../../dsl-forks/ChipFallback.js';

/** Maps Chip variants to Badge variants. */
function mapToBadgeVariant(variant: ChipVariant): 'default' | 'info' | 'warning' | 'danger' | 'success' | null {
  const map: Record<ChipVariant, 'default' | 'info' | 'warning' | 'danger' | 'success' | null> = {
    neutral: 'default',
    info: 'info',
    warning: 'warning',
    danger: 'danger',
    success: 'success',
    purple: null,
  };
  return map[variant];
}

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: ChipVariant;
  /** `sm` (default): 20 px. `xs`: 16 px, for a label inside a row of text. */
  size?: ChipSize;
  /** A decorative icon before the text (hidden from the accessible name: the text says it). */
  icon?: ReactNode;
  children: ReactNode;
}

/** A small label of a fact or a state: host, state, program. One component so that every chip has the same height, padding and weight. */
export function Chip({ variant = 'neutral', size = 'sm', icon, className, children, ...rest }: ChipProps) {
  const badgeVariant = mapToBadgeVariant(variant);
  const isStringIcon = typeof icon === 'string';
  // Badge draws a text label only (a node would be written as "[object Object]"): a chip holding a node stays on the fallback.
  const label = typeof children === 'string' || typeof children === 'number' ? children : undefined;
  const canUseBadge = badgeVariant !== null && isStringIcon && label !== undefined;

  if (canUseBadge) {
    // Badge takes its data-* attributes as one `data` object (key without the prefix), not as props.
    const data: Record<string, string> = {};
    for (const [key, value] of Object.entries(rest)) {
      if (key.startsWith('data-')) {
        data[key.slice(5)] = String(value);
      }
    }
    return (
      <Badge
        label={label}
        variant={badgeVariant}
        icon={icon}
        size={size === 'xs' ? 'xs' : 'sm'}
        {...(Object.keys(data).length > 0 ? { data } : {})}
      />
    );
  }

  // Fallback for 'purple' variant (Badge has no identity hue mapping) or ReactNode icons (Badge expects string names only)
  return <ChipFallback variant={variant} size={size} icon={icon} className={className} {...rest}>{children}</ChipFallback>;
}
