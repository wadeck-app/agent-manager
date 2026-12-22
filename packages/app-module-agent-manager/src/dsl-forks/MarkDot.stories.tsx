import type { Meta, StoryObj } from '@storybook/react-vite';
import { MarkDot } from './MarkDot.js';

const meta = { title: 'dsl-forks/MarkDot', component: MarkDot } satisfies Meta<typeof MarkDot>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Red: Story = { args: { barClass: 'bg-hue-red' } };
export const Accent: Story = { args: { barClass: 'bg-primary' } };
