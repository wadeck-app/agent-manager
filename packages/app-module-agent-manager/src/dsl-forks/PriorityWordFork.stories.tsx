import type { Meta, StoryObj } from '@storybook/react-vite';
import { PriorityWordFork } from './PriorityWordFork.js';

const meta = { title: 'dsl-forks/PriorityWordFork', component: PriorityWordFork } satisfies Meta<typeof PriorityWordFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: 'Interrupt' } };
