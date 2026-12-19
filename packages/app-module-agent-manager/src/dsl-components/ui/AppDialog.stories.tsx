import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppDialog } from './AppDialog.js';

const meta = { title: 'ui/AppDialog', component: AppDialog, parameters: { layout: 'fullscreen' } } satisfies Meta<typeof AppDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;

export const Narrow: Story = { args: { title: 'Stop the session?', size: 'narrow', onClose: noop, children: 'The agent is stopped; its log stays.' } };
export const Wide: Story = { args: { title: 'New session', size: 'wide', onClose: noop, children: 'A form goes here.' } };
export const Dirty: Story = { args: { title: 'Edit', dirty: true, onClose: noop, children: 'Closing asks "Discard changes?".' } };
export const NotDismissible: Story = { args: { title: 'Saving', dismissible: false, onClose: noop, children: 'Escape and the backdrop do nothing while a request runs.' } };
