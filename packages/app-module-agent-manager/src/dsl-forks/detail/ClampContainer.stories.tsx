import type { Meta, StoryObj } from '@storybook/react-vite';
import { ClampContainer } from './ClampContainer.js';

const TEXT = Array.from({ length: 12 }, (_, index) => `Line ${index + 1} of a long assistant message.`).join(' ');

const meta = { title: 'dsl-forks/detail/ClampContainer', component: ClampContainer, args: { innerRef: null, lines: 3, children: TEXT } } satisfies Meta<typeof ClampContainer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Clamped: Story = { args: { open: false, cut: true } };
export const Open: Story = { args: { open: true, cut: false } };
export const ShortEnough: Story = { args: { open: false, cut: false, children: 'A short message.' } };
