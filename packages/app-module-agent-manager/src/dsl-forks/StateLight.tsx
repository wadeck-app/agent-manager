/**
 * @fork
 * @upstream StateLight
 * @lacks a compact state indicator drawn as a 7px dot, a 7px ring or a 14px red "!" box, shapes dsl-ui has no component for
 * @considered Icon, Badge, Spinner
 */

import type { ReactNode } from 'react';

export interface StateLightProps {
	/** 'dot' (blue), 'ring' (muted border) or 'pill' (red "!" box). */
	kind: 'dot' | 'ring' | 'pill';
}

const PILL_CLASS = 'inline-flex h-3.5 w-3.5 items-center justify-center rounded bg-hue-red-bg text-[10.5px] font-bold leading-none text-hue-red';

export function StateLight({ kind }: StateLightProps): ReactNode {
	if (kind === 'dot') {
		return <span aria-hidden="true" className="inline-block h-[7px] w-[7px] rounded-full bg-hue-blue" />;
	}
	if (kind === 'ring') {
		return <span aria-hidden="true" className="inline-block h-[7px] w-[7px] rounded-full border-[1.5px] border-muted" />;
	}
	return (
		<span aria-hidden="true" className={PILL_CLASS}>
			!
		</span>
	);
}
