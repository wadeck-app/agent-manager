/**
 * @fork
 * @upstream ResponsiveAside
 * @lacks a responsive aside landmark that floats over the main content on mobile and sits beside it on desktop, with media-query-driven width transitions; dsl-ui has no landmark wrapper with floating panel behavior
 * @considered Drawer, Card
 */

import type { ReactNode } from 'react';

export interface AsidePanelShellProps {
	children: ReactNode;
	ariaLabel: string;
	phone: boolean;
	wide: boolean;
}

const WIDE_CLASS = 'w-am-aside';
const NARROW_CLASS = 'w-64';

// Beats the align-items: center of the row it sits in (the log row is a dsl-ui HorizontalStack): without it the aside is as tall as its content and is centred (kuf7vb71).
const STRETCH = { alignSelf: 'stretch' } as const;

export function AsidePanelShell({ children, ariaLabel, phone, wide }: AsidePanelShellProps) {
	const widthClass = wide ? WIDE_CLASS : NARROW_CLASS;
	const className = phone
		? `flex min-h-0 shrink-0 flex-col border-l border-border absolute inset-y-0 right-0 z-10 w-[min(20rem,92%)] bg-surface shadow-lg`
		: `flex min-h-0 shrink-0 flex-col border-l border-border ${widthClass}`;

	return (
		<aside aria-label={ariaLabel} className={className} style={STRETCH}>
			{children}
		</aside>
	);
}
