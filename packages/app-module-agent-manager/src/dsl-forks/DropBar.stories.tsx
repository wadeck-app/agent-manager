import type { Meta, StoryObj } from '@storybook/react-vite';
import { DropBar } from './DropBar.js';

const meta = {
  title: 'dsl-forks/DropBar',
  component: DropBar,
  decorators: [(Story) => <div style={{ position: 'relative', height: 40, width: 280 }}>A dragged-over row<Story /></div>],
} satisfies Meta<typeof DropBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Before: Story = { args: { edge: 'before' } };
export const After: Story = { args: { edge: 'after' } };
export const Hidden: Story = { args: { edge: undefined } };
