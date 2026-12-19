import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { HeaderSecondRow } from './HeaderSecondRow.js';

const meta = { title: 'dsl-forks/HeaderSecondRow', component: HeaderSecondRow } satisfies Meta<typeof HeaderSecondRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Chips: Story = { args: { children: [<Text key="a" text="+12 -3" size="xs" />, <Text key="b" text="main" size="xs" />] } };
