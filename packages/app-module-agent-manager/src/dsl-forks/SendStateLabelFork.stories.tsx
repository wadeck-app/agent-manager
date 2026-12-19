import type { Meta, StoryObj } from '@storybook/react-vite';
import { SendStateLabelFork } from './SendStateLabelFork.js';

const meta = { title: 'dsl-forks/SendStateLabelFork', component: SendStateLabelFork } satisfies Meta<typeof SendStateLabelFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Sending: Story = { args: { label: 'Sending', tooltip: 'The message is on its way', colorClass: 'text-muted' } };
export const Delivered: Story = { args: { label: 'Delivered', tooltip: 'The daemon accepted the message', colorClass: 'text-hue-green' } };
export const Failed: Story = { args: { label: 'Failed', tooltip: 'Nothing was sent', colorClass: 'text-hue-red' } };
