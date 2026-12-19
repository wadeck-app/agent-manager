import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { TreeRow } from './TreeRow.js';

const noop = () => undefined;

const meta = {
  title: 'dsl-forks/TreeRow',
  component: TreeRow,
  args: { depth: 0, selected: false, expanded: false, onClick: noop, onFocus: noop, tabIndex: 0, dataFolderPath: '/work/agent-manager', children: <Text text="agent-manager" size="sm" /> },
  decorators: [(Story) => <ul role="tree" aria-label="Folders"><Story /></ul>],
} satisfies Meta<typeof TreeRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Collapsed: Story = {};
export const Expanded: Story = { args: { expanded: true } };
export const Selected: Story = { args: { selected: true } };
export const Nested: Story = { args: { depth: 3, expanded: true } };
export const WithTooltip: Story = { args: { tooltipContent: '/work/agent-manager' } };
