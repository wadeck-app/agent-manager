import type { Meta, StoryObj } from '@storybook/react';
import { useRef } from 'react';

import { useFillContentArea } from './useFillContentArea.js';

function Demo({ minHeight }: { minHeight: number }) {
	const root = useRef<HTMLDivElement>(null);
	useFillContentArea(root, minHeight);
	return (
		<main className="p-4">
			<div className="p-4">
				<div ref={root} className="overflow-auto border border-border bg-surface text-sm text-content">
					Fills the content area: it stretches over the padding of the frames above it and takes the height left below its top edge. Resize the window to see it follow.
				</div>
			</div>
		</main>
	);
}

const meta: Meta<typeof Demo> = {
	title: 'Candidates/useFillContentArea',
	component: Demo,
	parameters: { layout: 'fullscreen' },
};
export default meta;

type Story = StoryObj<typeof Demo>;

export const Default: Story = { args: { minHeight: 200 } };

/** A window shorter than the minimum: the element keeps `minHeight` and the page scrolls. */
export const LargeMinimum: Story = { args: { minHeight: 900 } };
