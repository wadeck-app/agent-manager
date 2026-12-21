import type { Meta, StoryObj } from '@storybook/react-vite';
import { ScrollbarCorner } from './ScrollbarCorner.js';

const meta = { title: 'dsl-forks/ScrollbarCorner', component: ScrollbarCorner } satisfies Meta<typeof ScrollbarCorner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithState: Story = {
  args: { children: '0' },
  decorators: [(Story) => <div style={{ position: 'relative', height: '8rem', width: '12rem', border: '1px solid currentColor' }}><Story /></div>],
};
