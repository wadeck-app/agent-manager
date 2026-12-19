import type { Meta, StoryObj } from '@storybook/react-vite';
import { ExpandMark } from './ExpandMark.js';

const meta = { title: 'dsl-forks/ExpandMark', component: ExpandMark } satisfies Meta<typeof ExpandMark>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = { args: { open: false, enabled: true } };
export const Open: Story = { args: { open: true, enabled: true } };
export const NothingToOpen: Story = { args: { open: false, enabled: false } };
