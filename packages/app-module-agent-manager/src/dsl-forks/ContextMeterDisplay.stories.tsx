import type { Meta, StoryObj } from '@storybook/react-vite';
import { ContextMeterDisplay } from './ContextMeterDisplay.js';

const meta = { title: 'dsl-forks/ContextMeterDisplay', component: ContextMeterDisplay, args: { ariaLabel: 'Context used: 42%', toneClass: '', children: '42%' } } satisfies Meta<typeof ContextMeterDisplay>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Low: Story = {};
export const Warning: Story = { args: { ariaLabel: 'Context used: 85%', toneClass: 'text-warning-text', children: '85%' } };
export const Danger: Story = { args: { ariaLabel: 'Context used: 98%', toneClass: 'text-danger-text', children: '98%' } };
