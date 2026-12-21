/**
 * @fork
 * @upstream VerticalTabBar
 * @lacks a slim vertical aside rail with centered icon-based buttons and gaps between sections; dsl-ui has no vertical tab bar with this layout
 * @considered VerticalStack, IconButton
 */

import type { ReactNode } from 'react';

export interface CollapsedAsideRailProps {
	children: ReactNode;
	ariaLabel: string;
}

const RAIL_CLASS = 'flex min-h-0 w-am-hit shrink-0 flex-col items-center gap-2 border-l border-border py-1';

// Same reason as the open panel (AsidePanelShell): the row of the log centres what has no height of its own.
const STRETCH = { alignSelf: 'stretch' } as const;

export function CollapsedAsideRail({ children, ariaLabel }: CollapsedAsideRailProps) {
	return (
		<aside aria-label={ariaLabel} className={RAIL_CLASS} style={STRETCH}>
			{children}
		</aside>
	);
}
