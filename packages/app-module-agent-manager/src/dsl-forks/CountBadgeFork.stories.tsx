import type { Meta, StoryObj } from '@storybook/react-vite';
import { CountBadgeFork } from './CountBadgeFork.js';

const meta = { title: 'dsl-forks/CountBadgeFork', component: CountBadgeFork, args: { children: 3 } } satisfies Meta<typeof CountBadgeFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};
export const Primary: Story = { args: { tone: 'primary' } };
export const Danger: Story = { args: { tone: 'danger' } };
export const Warning: Story = { args: { tone: 'warning' } };
export const Info: Story = { args: { tone: 'info' } };
export const TwoDigits: Story = { args: { children: 42 } };
export const Pill: Story = { args: { children: 1234 } };
