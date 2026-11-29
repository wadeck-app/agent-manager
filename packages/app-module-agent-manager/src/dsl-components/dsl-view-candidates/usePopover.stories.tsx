import type { Meta, StoryObj } from '@storybook/react';
import { ButtonAction, FieldText } from '@wadeck-app/dsl-ui';
import { useState } from 'react';

import { usePopover } from './usePopover.js';

const PANEL_CLASS = 'absolute left-0 top-full z-10 mt-1 flex w-56 flex-col gap-2 rounded border border-border bg-surface p-3';

function Demo({ focusOnOpen }: { focusOnOpen: string }) {
	const { open, setOpen, box, panelId } = usePopover(focusOnOpen);
	const [name, setName] = useState('');
	return (
		<div ref={box} className="relative inline-block text-sm text-content">
			<ButtonAction label="Options" ariaExpanded={open} onClick={() => setOpen(!open)} />
			{open ? (
				<div id={panelId} role="dialog" aria-label="Options" className={PANEL_CLASS}>
					<FieldText label="Name" value={name} onChange={(event) => setName(event.target.value)} />
					<ButtonAction label="Done" onClick={() => setOpen(false)} />
				</div>
			) : null}
		</div>
	);
}

const meta: Meta<typeof Demo> = {
	title: 'Candidates/usePopover',
	component: Demo,
	parameters: { layout: 'centered' },
};
export default meta;

type Story = StoryObj<typeof Demo>;

/** Opening moves the focus to the text box; Escape or a press outside closes it and the focus returns to the trigger. */
export const FocusesTheField: Story = { args: { focusOnOpen: 'input' } };

/** The focus goes to the first button of the panel instead. */
export const FocusesTheButton: Story = { args: { focusOnOpen: 'button' } };
