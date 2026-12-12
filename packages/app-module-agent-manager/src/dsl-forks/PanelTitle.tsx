/**
 * @fork
 * @upstream PanelHeading
 * @lacks an h3 heading element that wraps mixed content (SubagentsTitle or icon+text); dsl-ui Text with heading={3} renders a span, not an h3
 * @considered Text
 */

import type { ReactNode } from 'react';

export interface PanelTitleProps {
	children: ReactNode;
}

export function PanelTitle({ children }: PanelTitleProps) {
	return <h3>{children}</h3>;
}
