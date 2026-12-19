import type { Meta, StoryObj } from '@storybook/react-vite';
import { SelectAllIcon } from './SelectAllIcon.js';

const noop = () => undefined;

const meta = { title: 'dsl-forks/SelectAllIcon', component: SelectAllIcon, args: { onClick: noop, ids: ['a', 'b', 'c'] } } satisfies Meta<typeof SelectAllIcon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SelectAll: Story = { args: { all: false } };
export const SelectNone: Story = { args: { all: true } };
export const SelectAllIconOnly: Story = { args: { all: false, iconOnly: true } };
export const SelectNoneIconOnly: Story = { args: { all: true, iconOnly: true } };
