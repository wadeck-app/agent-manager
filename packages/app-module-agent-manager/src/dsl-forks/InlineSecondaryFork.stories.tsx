import type { Meta, StoryObj } from '@storybook/react-vite';
import { InlineSecondaryFork } from './InlineSecondaryFork.js';

const meta = { title: 'dsl-forks/InlineSecondaryFork', component: InlineSecondaryFork } satisfies Meta<typeof InlineSecondaryFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { textClass: 'text-am-xs', children: 'packages/app-module-agent-manager' } };
export const Larger: Story = { args: { textClass: 'text-am-sm', children: 'packages/app-module-agent-manager' } };
