import { Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

export type BannerTone = 'error' | 'warning' | 'info';

const TONE_CLASS: Record<BannerTone, string> = {
	error: 'border-danger bg-danger-bg text-hue-red',
	warning: 'border-warning bg-warning-bg text-warning-text',
	info: 'border-border bg-info-bg text-info-text',
};
const BANNER_CLASS = 'flex flex-wrap items-start gap-x-2 gap-y-1 rounded border px-3 py-2 text-sm';
const ICON_CLASS = 'mt-0.5 h-4 w-4 shrink-0';
const BODY_CLASS = 'min-w-[10rem] flex-1 break-words';

export interface BannerProps {
	tone: BannerTone;
	children: ReactNode;
	/** The action that can fix it ("Retry"), rendered after the message. */
	action?: ReactNode;
}

/**
 * @dsl-view-candidate status: incubating
 * @registryCategory feedback
 *
 * A message the user must see, with an icon, rich content and an optional action at the end. An error is announced at once (role alert), the other tones
 * politely (role status). The message keeps at least 10rem and breaks long words, so the action wraps under it on a narrow container instead of squeezing it.
 */
export function Banner({ tone, children, action }: BannerProps) {
	const Icon = tone === 'info' ? Info : TriangleAlert;
	return (
		<div role={tone === 'error' ? 'alert' : 'status'} className={`${BANNER_CLASS} ${TONE_CLASS[tone]}`}>
			<Icon aria-hidden="true" className={ICON_CLASS} />
			<div className={BODY_CLASS}>{children}</div>
			{action}
		</div>
	);
}
