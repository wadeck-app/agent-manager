import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { SendHeaderLine } from './SendHeaderLine.js';

const meta = { title: 'dsl-forks/detail/log/SendHeaderLine', component: SendHeaderLine } satisfies Meta<typeof SendHeaderLine>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: <Text text="Sent 2 min ago" size="xs" /> } };
