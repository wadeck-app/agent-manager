import type { Meta, StoryObj } from '@storybook/react-vite';
import { MoreChipDisplay } from './MoreChipDisplay.js';

const meta = { title: 'dsl-forks/MoreChipDisplay', component: MoreChipDisplay } satisfies Meta<typeof MoreChipDisplay>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { ariaLabel: '3 more: branch, diff, tokens', children: '+3' } };
