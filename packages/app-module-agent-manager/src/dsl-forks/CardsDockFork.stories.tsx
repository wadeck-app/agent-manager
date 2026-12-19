import type { Meta, StoryObj } from '@storybook/react-vite';
import { CardsDockFork } from './CardsDockFork.js';

const meta = { title: 'dsl-forks/CardsDockFork', component: CardsDockFork } satisfies Meta<typeof CardsDockFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { children: null } };
export const OneCard: Story = { args: { children: <div>One card</div> } };
export const ManyCardsScroll: Story = {
  args: { children: Array.from({ length: 15 }, (_, i) => <div key={i}>Card {i + 1}</div>) },
  decorators: [(Story) => <div style={{ display: 'flex', flexDirection: 'column', height: 240 }}><Story /></div>],
};
