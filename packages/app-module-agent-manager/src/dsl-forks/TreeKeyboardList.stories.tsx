import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { TreeKeyboardList } from './TreeKeyboardList.js';

const meta = { title: 'dsl-forks/TreeKeyboardList', component: TreeKeyboardList } satisfies Meta<typeof TreeKeyboardList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { ariaLabel: 'Folders', onKeyDown: () => undefined, listRef: { current: null }, children: <Text text="Tree rows" size="sm" /> } };
