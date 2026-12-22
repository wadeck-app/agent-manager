import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { TimeColumnFork } from './TimeColumnFork.js';

const meta = { title: 'dsl-forks/TimeColumnFork', component: TimeColumnFork } satisfies Meta<typeof TimeColumnFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Short: Story = { args: { children: <Text text="4m" size="xs" tone="muted" tabular /> } };
export const Widest: Story = { args: { children: <Text text="<1m" size="xs" tone="muted" tabular /> } };
export const Empty: Story = { args: {} };
