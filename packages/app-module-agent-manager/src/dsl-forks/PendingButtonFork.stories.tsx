import type { Meta, StoryObj } from '@storybook/react-vite';
import { PendingButtonFork } from './PendingButtonFork.js';

const noop = () => undefined;

const meta = { title: 'dsl-forks/PendingButtonFork', component: PendingButtonFork, args: { label: 'Refresh', onClick: noop } } satisfies Meta<typeof PendingButtonFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = { args: { resultLine: undefined, loading: false } };
export const Loading: Story = { args: { resultLine: undefined, loading: true } };
export const WithResult: Story = { args: { resultLine: 'Done in 1.2 s', loading: false } };
export const WithFailure: Story = { args: { resultLine: 'Failed: the daemon did not answer', loading: false } };
