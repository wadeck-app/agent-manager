import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { HeaderLineRow } from './HeaderLineRow.js';

const meta = {
  title: 'dsl-forks/HeaderLineRow',
  component: HeaderLineRow,
  args: { innerRef: null, children: [<Text key="name" text="refactor-auth" />, <Text key="state" text="Working" size="xs" />, <Text key="age" text="2 min" size="xs" />] },
} satisfies Meta<typeof HeaderLineRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Roomy: Story = { args: { tight: false } };
export const Tight: Story = { args: { tight: true } };
