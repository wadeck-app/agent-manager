import type { Meta, StoryObj } from '@storybook/react-vite';
import { MarkSlot } from './MarkSlot.js';

const meta = {
  title: 'dsl-forks/MarkSlot',
  component: MarkSlot,
  decorators: [(Story) => <div style={{ position: 'relative', height: '8rem', width: '2rem', marginLeft: '12rem' }}><Story /></div>],
} satisfies Meta<typeof MarkSlot>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Tick: Story = { args: { top: '40%', look: 'tick', markKey: 'a', onPick: () => undefined, tip: [{ label: 'Sent', value: '14:05' }, { label: 'Your message', value: 'Run the tests again and paste only the failures', clamp: 4 }] } };
export const Band: Story = { args: { top: '10%', height: '40%', look: 'band' } };
