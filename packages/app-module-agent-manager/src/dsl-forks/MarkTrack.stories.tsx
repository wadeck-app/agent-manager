import type { Meta, StoryObj } from '@storybook/react-vite';
import { MarkSlot } from './MarkSlot.js';
import { MarkTrack } from './MarkTrack.js';

const meta = { title: 'dsl-forks/MarkTrack', component: MarkTrack } satisfies Meta<typeof MarkTrack>;
export default meta;
type Story = StoryObj<typeof meta>;

const frame = { height: '16rem', display: 'flex' } as const;

export const Gutter: Story = {
  args: { trackRef: { current: null }, kind: 'gutter', ariaLabel: 'Gutter of your messages', children: <MarkSlot top="1rem" look="icon" markKey="a">*</MarkSlot> },
  decorators: [(Story) => <div style={frame}><Story /></div>],
};

export const Stripe: Story = {
  args: {
    trackRef: { current: null },
    kind: 'stripe',
    ariaLabel: 'Ruler of your messages',
    children: (
      <>
        <MarkSlot top="20%" height="30%" look="band" />
        <MarkSlot top="35%" look="tick" markKey="a" />
        <MarkSlot top="80%" look="tick" markKey="b" />
      </>
    ),
  },
  decorators: [(Story) => <div style={frame}><Story /></div>],
};

export const Empty: Story = {
  args: { trackRef: { current: null }, kind: 'gutter', ariaLabel: 'Gutter of your messages', children: null },
  decorators: [(Story) => <div style={frame}><Story /></div>],
};
