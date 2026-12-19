import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { StatusColumnFork } from './StatusColumnFork.js';

const meta = { title: 'dsl-forks/StatusColumnFork', component: StatusColumnFork } satisfies Meta<typeof StatusColumnFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Icon: Story = { args: { children: <Text text="*" /> } };
export const Pill: Story = { args: { pill: true, children: <Text text="12" size="xs" /> } };
export const ExtraClasses: Story = { args: { extraClasses: 'text-hue-red', children: <Text text="!" /> } };
