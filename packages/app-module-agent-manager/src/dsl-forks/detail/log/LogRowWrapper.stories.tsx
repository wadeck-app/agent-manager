import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { LogRowWrapper } from './LogRowWrapper.js';

const meta = {
  title: 'dsl-forks/detail/log/LogRowWrapper',
  component: LogRowWrapper,
  args: { rowKey: 'row-1', isHot: false, isFocusHot: false, locatePulse: 0, focusPulse: 0, children: <Text text="A log row" /> },
} satisfies Meta<typeof LogRowWrapper>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Normal: Story = {};
export const Hot: Story = { args: { isHot: true, locatePulse: 1 } };
export const FocusHot: Story = { args: { isHot: true, isFocusHot: true, focusPulse: 1 } };
