import type { Meta, StoryObj } from '@storybook/react-vite';
import { IconCounter } from './IconCounter.js';

const meta = { title: 'dsl-forks/IconCounter', component: IconCounter } satisfies Meta<typeof IconCounter>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { icon: 'arrow-up', count: 3, ariaLabel: '3 files added' } };
export const Zero: Story = { args: { icon: 'arrow-down', count: 0, ariaLabel: 'No files removed' } };
export const Many: Story = { args: { icon: 'arrow-up', count: 1280, ariaLabel: '1280 files added' } };
