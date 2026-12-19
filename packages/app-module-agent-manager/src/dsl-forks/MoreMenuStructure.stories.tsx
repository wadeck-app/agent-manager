import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { MoreMenuStructure } from './MoreMenuStructure.js';

const meta = { title: 'dsl-forks/MoreMenuStructure', component: MoreMenuStructure } satisfies Meta<typeof MoreMenuStructure>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: <Text text="More actions" /> } };
