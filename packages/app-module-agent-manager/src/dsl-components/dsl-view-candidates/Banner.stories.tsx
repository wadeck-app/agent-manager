import type { Meta, StoryObj } from '@storybook/react';
import { ButtonAction } from '@wadeck-app/dsl-ui';

import { Banner } from './Banner.js';

const meta: Meta<typeof Banner> = {
	title: 'Candidates/Banner',
	component: Banner,
	parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof Banner>;

/** The error tone is announced at once (role alert). */
export const ErrorTone: Story = { args: { tone: 'error', children: 'The list cannot be loaded.' } };

/** The warning tone is announced politely (role status). */
export const WarningTone: Story = { args: { tone: 'warning', children: 'Some entries are hidden by the filter.' } };

/** The info tone is announced politely (role status). */
export const InfoTone: Story = { args: { tone: 'info', children: 'The list refreshes every 5 seconds.' } };

/** The action sits at the end and wraps under the message on a narrow container. */
export const WithAction: Story = {
	args: {
		tone: 'error',
		children: (
			<>
				The list cannot be loaded: <strong>connection refused</strong>.
			</>
		),
		action: <ButtonAction label="Retry" onClick={() => undefined} />,
	},
};

/** A word without any break opportunity wraps inside the message instead of overflowing the banner. */
export const LongUnbreakableText: Story = {
	decorators: [
		(StoryComponent) => (
			<div className="w-72">
				<StoryComponent />
			</div>
		),
	],
	args: {
		tone: 'warning',
		children: 'very/long/path/without/any/space/that/keeps/going/and/going/and/going/until/the/banner/has/to/wrap/it/file.txt',
		action: <ButtonAction label="Copy" onClick={() => undefined} />,
	},
};
