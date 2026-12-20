import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { PageFontCard } from './PageFontCard.js';

const meta = { title: 'dsl-forks/PageFontCard', component: PageFontCard } satisfies Meta<typeof PageFontCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { children: <Text text="A note of the page, in the module font." size="sm" /> },
};
