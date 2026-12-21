import type { Meta, StoryObj } from '@storybook/react-vite';
import { MarkSlot } from './MarkSlot.js';
import { ScrollbarStrip } from './ScrollbarStrip.js';

const meta = { title: 'dsl-forks/ScrollbarStrip', component: ScrollbarStrip } satisfies Meta<typeof ScrollbarStrip>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A scroll area with its own scrollbar, the strip laid over it. */
const frame = { position: 'relative', height: '16rem', width: '12rem', border: '1px solid currentColor' } as const;
const scroll = { height: '100%', overflowY: 'scroll' } as const;

export const OverTheScrollbar: Story = {
  args: {
    trackRef: { current: null },
    ariaLabel: 'Scrollbar marks of your messages',
    description: '3 messages you sent. F2 in the log goes to the next message you sent, Shift+F2 to the previous one.',
    children: (
      <>
        <MarkSlot top="0%" height="30%" look="band" />
        <MarkSlot top="20%" look="tick" markKey="a" onPick={() => undefined} />
        <MarkSlot top="55%" look="tick" markKey="b" onPick={() => undefined} />
        <MarkSlot top="90%" look="tick" markKey="c" onPick={() => undefined} />
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div style={frame}>
        <div style={scroll}>
          <div style={{ height: '60rem' }}>Scrolling content</div>
        </div>
        <Story />
      </div>
    ),
  ],
};

export const Empty: Story = {
  args: { ...OverTheScrollbar.args, children: null },
  decorators: OverTheScrollbar.decorators!,
};
