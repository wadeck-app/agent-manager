import type { Meta, StoryObj } from '@storybook/react-vite';
import { HandOverGlyph } from './HandOverGlyph.js';

const meta = {
  title: 'dsl-forks/HandOverGlyph',
  component: HandOverGlyph,
  // The glyph is a fragment of SVG shapes: it needs an svg parent to be drawn.
  decorators: [
    (Story) => (
      <svg viewBox="0 0 24 24" width={48} height={48} aria-hidden="true">
        <Story />
      </svg>
    ),
  ],
} satisfies Meta<typeof HandOverGlyph>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FreeTerminal: Story = { args: { state: 'free', target: 'hc' } };
export const BusyTerminal: Story = { args: { state: 'busy', target: 'hc' } };
export const UnknownTerminal: Story = { args: { state: 'unknown', target: 'hc' } };
export const FreeWeb: Story = { args: { state: 'free', target: 'stream-json' } };
export const BusyWeb: Story = { args: { state: 'busy', target: 'stream-json' } };
export const UnknownWeb: Story = { args: { state: 'unknown', target: 'stream-json' } };
