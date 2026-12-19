import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { TreeRowStatusLine } from './TreeRowStatusLine.js';

const meta = {
  title: 'dsl-forks/TreeRowStatusLine',
  component: TreeRowStatusLine,
  decorators: [(Story) => <ul role="tree" aria-label="Folders"><Story /></ul>],
} satisfies Meta<typeof TreeRowStatusLine>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = { args: { depth: 1, children: <Text text="Loading..." size="xs" /> } };
export const Empty: Story = { args: { depth: 2, children: <Text text="No sub-folders." size="xs" /> } };
export const Failed: Story = { args: { depth: 1, children: <Text text="Could not read this folder." size="xs" /> } };
