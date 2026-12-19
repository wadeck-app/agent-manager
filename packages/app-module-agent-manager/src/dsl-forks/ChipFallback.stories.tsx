import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChipFallback } from './ChipFallback.js';

const meta = { title: 'dsl-forks/ChipFallback', component: ChipFallback, args: { variant: 'neutral', children: 'Chip' } } satisfies Meta<typeof ChipFallback>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};
export const Info: Story = { args: { variant: 'info', children: 'Info' } };
export const Warning: Story = { args: { variant: 'warning', children: 'Warning' } };
export const Danger: Story = { args: { variant: 'danger', children: 'Danger' } };
export const Success: Story = { args: { variant: 'success', children: 'Success' } };
export const Purple: Story = { args: { variant: 'purple', children: 'Background' } };
export const ExtraSmall: Story = { args: { size: 'xs', children: 'Small chip' } };
export const WithIcon: Story = { args: { variant: 'info', icon: '*', children: 'With icon' } };
