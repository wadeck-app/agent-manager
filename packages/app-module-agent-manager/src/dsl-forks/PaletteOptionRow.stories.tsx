import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { PaletteOptionRow } from './PaletteOptionRow.js';

const noop = () => undefined;

const meta = {
  title: 'dsl-forks/PaletteOptionRow',
  component: PaletteOptionRow,
  args: { id: 'opt-1', onMouseDown: noop, onClick: noop, tooltipContent: 'Open the session', children: <Text text="refactor-auth" size="sm" /> },
} satisfies Meta<typeof PaletteOptionRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = { args: { selected: false } };
export const Selected: Story = { args: { selected: true } };
