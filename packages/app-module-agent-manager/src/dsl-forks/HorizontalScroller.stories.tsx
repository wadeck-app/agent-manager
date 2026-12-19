import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { HorizontalScroller } from './HorizontalScroller.js';

const meta = { title: 'dsl-forks/HorizontalScroller', component: HorizontalScroller } satisfies Meta<typeof HorizontalScroller>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    elementRef: { current: null },
    children: <Text text="A long line of columns that does not fit the available width and scrolls horizontally instead of wrapping onto a second line." />,
  },
};
