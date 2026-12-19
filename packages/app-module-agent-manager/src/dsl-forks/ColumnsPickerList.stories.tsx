import type { Meta, StoryObj } from '@storybook/react-vite';
import { ColumnsPickerList } from './ColumnsPickerList.js';

const meta = { title: 'dsl-forks/ColumnsPickerList', component: ColumnsPickerList, args: { ariaLabel: 'Columns', onKeyDown: () => undefined } } satisfies Meta<typeof ColumnsPickerList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { children: null } };
export const WithOptions: Story = { args: { children: [<div key="a" role="option" aria-selected={true}>Name</div>, <div key="b" role="option" aria-selected={false}>Status</div>, <div key="c" role="option" aria-selected={false}>Updated</div>] } };
