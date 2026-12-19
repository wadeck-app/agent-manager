import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { ListLayoutPanelFork } from './ListLayoutPanelFork.js';

const meta = { title: 'dsl-forks/ListLayoutPanelFork', component: ListLayoutPanelFork } satisfies Meta<typeof ListLayoutPanelFork> ;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: [<Text key="a" text="Flat list" />, <Text key="b" text="Grouped by workspace" />] } };
