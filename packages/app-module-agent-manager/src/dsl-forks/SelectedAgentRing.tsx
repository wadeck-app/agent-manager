/**
 * @fork
 * @upstream FocusRing
 * @lacks a focus ring (border with rounded corners) around a child element in native CSS; dsl-ui has no component for a selection border on a visual element
 * @considered Box, Card
 */

import type { ReactNode } from 'react';

export interface SelectedAgentRingProps {
	children: ReactNode;
	ariaLabel: string;
}

export function SelectedAgentRing({ children, ariaLabel }: SelectedAgentRingProps) {
	return (
		<span role="img" aria-label={ariaLabel} className="inline-flex rounded-full border-2 border-primary p-0.5">
			{children}
		</span>
	);
}
