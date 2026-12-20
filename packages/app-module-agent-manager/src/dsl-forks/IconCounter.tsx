/**
 * @fork
 * @upstream StatBadge
 * @lacks a stacked icon and count in a column with the count in tabular-nums font; dsl-ui has no component combining a visual icon (not text) with a numeric badge in layout order
 * @considered Icon, Badge, HorizontalStack, VerticalStack
 */

import { Icon, type IconName } from '@wadeck-app/dsl-ui';

type Tone = React.ComponentProps<typeof Icon>['tone'];

export interface IconCounterProps {
	icon: IconName;
	count: number;
	tone?: Tone;
	ariaLabel: string;
}

export function IconCounter({ icon, count, tone = 'muted', ariaLabel }: IconCounterProps) {
	return (
		<span role="img" aria-label={ariaLabel} className="flex flex-col items-center gap-1 text-am-xs text-muted">
			<Icon name={icon} tone={tone} />
			<span aria-hidden="true" className="tabular-nums text-content">
				{count}
			</span>
		</span>
	);
}
