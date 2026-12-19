import type { Meta, StoryObj } from '@storybook/react-vite';
import { ColumnsPickerRow } from './ColumnsPickerRow.js';

const meta = { title: 'dsl-forks/ColumnsPickerRow', component: ColumnsPickerRow, args: { selected: false, tabIndex: 0, onClick: () => undefined, tooltipContent: 'Show the column', children: 'Status' } } satisfies Meta<typeof ColumnsPickerRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Selected: Story = { args: { selected: true } };
export const NotTabbable: Story = { args: { tabIndex: -1 } };
