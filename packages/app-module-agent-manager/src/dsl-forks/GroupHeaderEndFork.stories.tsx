import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { GroupHeaderEndFork } from './GroupHeaderEndFork.js';

const meta = { title: 'dsl-forks/GroupHeaderEndFork', component: GroupHeaderEndFork } satisfies Meta<typeof GroupHeaderEndFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TwoColumns: Story = { args: { children: [<Text key="a" text="cog" />, <Text key="b" text="state" />] } };
