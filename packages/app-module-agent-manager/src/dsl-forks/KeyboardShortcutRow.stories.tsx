import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { KeyboardKey } from './KeyboardShortcutsPanel.js';
import { KeyboardShortcutRow } from './KeyboardShortcutRow.js';

const meta = {
  title: 'dsl-forks/KeyboardShortcutRow',
  component: KeyboardShortcutRow,
  args: { keys: <KeyboardKey>r</KeyboardKey>, children: <Text text="Reply: focus the reply box" size="sm" /> },
} satisfies Meta<typeof KeyboardShortcutRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OneKey: Story = {};
export const TwoKeys: Story = { args: { keys: [<KeyboardKey key="a">Alt+Up</KeyboardKey>, <KeyboardKey key="b">Alt+Down</KeyboardKey>] } };
