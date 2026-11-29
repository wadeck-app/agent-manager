import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';

import { SplitPane } from './SplitPane.js';

const ITEMS = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'];

function Demo({ storageKey, defaultShare, maxShare }: { storageKey: string; defaultShare?: number; maxShare?: number }) {
	const [selected, setSelected] = useState<string | undefined>(undefined);
	return (
		<div className="h-80 w-full border border-border text-sm text-content">
			<SplitPane
				storageKey={storageKey}
				defaultShare={defaultShare}
				maxShare={maxShare}
				separatorLabel="Resize the items"
				listLabel="Items"
				detailLabel="Item detail"
				detailOpen={selected !== undefined}
				list={
					<ul className="min-h-0 flex-1 overflow-auto p-2">
						{ITEMS.map((item) => (
							<li key={item}>
								<a href={`#${item}`} className="block px-2 py-1" onClick={() => setSelected(item)}>
									{item}
								</a>
							</li>
						))}
					</ul>
				}
				detail={
					<div className="min-h-0 flex-1 overflow-auto p-4">
						{selected === undefined ? (
							'Choose an item.'
						) : (
							<>
								<a href="#back" className="mb-2 block lg:hidden" onClick={() => setSelected(undefined)}>
									Back to the items
								</a>
								{selected}
							</>
						)}
					</div>
				}
			/>
		</div>
	);
}

const meta: Meta<typeof Demo> = {
	title: 'Candidates/SplitPane',
	component: Demo,
	parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof Demo>;

/** Automatic width: 22 % of the container. Drag the separator or use the arrow keys, Home and End: the width is saved and survives a reload. */
export const Default: Story = { args: { storageKey: 'stories.splitPane.default' } };

/** The first pane starts at 35 % and may never take more than 50 %. */
export const WideFirstPane: Story = { args: { storageKey: 'stories.splitPane.wide', defaultShare: 0.35, maxShare: 0.5 } };
