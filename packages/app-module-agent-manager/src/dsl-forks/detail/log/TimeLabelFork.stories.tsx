import type { Meta, StoryObj } from '@storybook/react-vite';
import { TimeLabelFork } from './TimeLabelFork.js';

const meta = { title: 'dsl-forks/detail/log/TimeLabelFork', component: TimeLabelFork } satisfies Meta<typeof TimeLabelFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { timestamp: 1_700_000_000_000, relativeText: '2 min ago' } };
