import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { KeyboardKey, KeyboardShortcutsPanel } from './KeyboardShortcutsPanel.js';

const meta = {
  title: 'dsl-forks/KeyboardShortcutsPanel',
  component: KeyboardShortcutsPanel,
  args: { onOpenChange: () => undefined, panelId: 'shortcuts-panel', children: <Text text="Ctrl+K opens the command palette." size="sm" /> },
} satisfies Meta<typeof KeyboardShortcutsPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = { args: { open: false, hideButton: false } };
export const Open: Story = { args: { open: true, hideButton: false } };
export const OpenAnchoredBelowParent: Story = { args: { open: true, hideButton: true } };
export const KeyCap: Story = { args: { open: false, hideButton: false }, render: () => <KeyboardKey>Ctrl</KeyboardKey> };
