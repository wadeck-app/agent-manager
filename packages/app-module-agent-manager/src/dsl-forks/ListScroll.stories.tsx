import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { ListScroll } from './ListScroll.js';

const meta = { title: 'dsl-forks/ListScroll', component: ListScroll } satisfies Meta<typeof ListScroll>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Listbox: Story = { args: { label: 'Sessions', children: <Text text="Session one" /> } };
export const Tree: Story = { args: { label: 'Folders', role: 'tree', children: <Text text="Folder one" /> } };
