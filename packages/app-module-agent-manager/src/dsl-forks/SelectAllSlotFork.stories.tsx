import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { SelectAllSlotFork } from './SelectAllSlotFork.js';

const meta = { title: 'dsl-forks/SelectAllSlotFork', component: SelectAllSlotFork, args: { children: <Text text="Select all" size="xs" /> } } satisfies Meta<typeof SelectAllSlotFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Normal: Story = {};
export const Compact: Story = { args: { compact: true } };
