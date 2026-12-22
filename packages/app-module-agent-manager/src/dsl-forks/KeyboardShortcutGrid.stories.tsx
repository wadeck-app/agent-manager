import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { KeyboardKey } from './KeyboardShortcutsPanel.js';
import { KeyboardShortcutList } from './KeyboardShortcutGrid.js';
import { KeyboardShortcutRow } from './KeyboardShortcutRow.js';

const meta = {
  title: 'dsl-forks/KeyboardShortcutGrid',
  component: KeyboardShortcutList,
  args: { children: null },
  decorators: [(Story) => <div style={{ width: '20rem' }}><Story /></div>],
} satisfies Meta<typeof KeyboardShortcutList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const Aligned: Story = {
  render: () => (
    <KeyboardShortcutList>
      <KeyboardShortcutRow keys={<KeyboardKey>r</KeyboardKey>}>
        <Text text="Reply" size="sm" />
      </KeyboardShortcutRow>
      <KeyboardShortcutRow keys={[<KeyboardKey key="a">Alt+Up</KeyboardKey>, <KeyboardKey key="b">Alt+Down</KeyboardKey>]}>
        <Text text="A long description that wraps inside its own column and never goes under the keys, whatever the width." size="sm" />
      </KeyboardShortcutRow>
    </KeyboardShortcutList>
  ),
};
