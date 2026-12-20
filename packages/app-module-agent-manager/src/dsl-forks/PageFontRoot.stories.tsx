import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { PageFontRoot } from './PageFontRoot.js';

const meta = { title: 'dsl-forks/PageFontRoot', component: PageFontRoot } satisfies Meta<typeof PageFontRoot>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Spaced: Story = {
  args: {
    spaced: true,
    children: [<Text key="a" text="The page root carries the module font (Geist)." />, <Text key="b" text="A second block of the page." />],
  },
};
