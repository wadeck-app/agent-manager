import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { OptionShellRow } from './OptionShellRow.js';

const noop = () => undefined;

const meta = {
  title: 'dsl-forks/OptionShellRow',
  component: OptionShellRow,
  args: {
    id: 'session-1',
    selected: false,
    tabbable: true,
    role: 'option',
    multiline: false,
    herdrBox: false,
    dragged: false,
    display_name: 'refactor-auth',
    checkbox: null,
    children: <Text text="refactor-auth" size="sm" />,
    onClick: noop,
    onKeyDown: noop,
    onMouseDown: noop,
    onContextMenu: noop,
  },
} satisfies Meta<typeof OptionShellRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};
export const Selected: Story = { args: { selected: true } };
export const Tinted: Story = { args: { tint: 'bg-hue-blue-bg' } };
export const HerdrBox: Story = { args: { herdrBox: true } };
export const Dragged: Story = { args: { dragged: true } };
export const SelectedInMultiSelection: Story = { args: { selection_mode: true, selected_in_multi: true, checkbox: <Text text="[x]" size="xs" /> } };
export const SelectionMode: Story = { args: { selection_mode: true, checkbox: <Text text="[ ]" size="xs" /> } };
export const TreeItem: Story = { args: { role: 'treeitem', level: 2, expanded: true } };
export const CustomLook: Story = { args: { look: { selected: 'bg-primary-light', idle: 'bg-muted-bg' } } };
