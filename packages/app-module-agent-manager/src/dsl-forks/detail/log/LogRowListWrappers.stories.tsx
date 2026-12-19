import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { LogRowListWrapper } from './LogRowListWrappers.js';

const meta = {
  title: 'dsl-forks/detail/log/LogRowListWrappers',
  component: LogRowListWrapper,
  args: { children: [<Text key="a" text="First row" />, <Text key="b" text="Second row" />] },
} satisfies Meta<typeof LogRowListWrapper>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Tight: Story = { args: { gap: 'gap-1' } };
export const Spacious: Story = { args: { gap: 'gap-4' } };
