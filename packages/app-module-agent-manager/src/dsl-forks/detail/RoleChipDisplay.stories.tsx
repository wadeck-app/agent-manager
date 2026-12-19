import type { Meta, StoryObj } from '@storybook/react-vite';
import { RoleChipDisplay } from './RoleChipDisplay.js';

const meta = { title: 'dsl-forks/detail/RoleChipDisplay', component: RoleChipDisplay } satisfies Meta<typeof RoleChipDisplay> ;
export default meta;
type Story = StoryObj<typeof meta>;

export const Role: Story = { args: { ariaLabel: 'Role: reviewer', isError: false, children: 'reviewer' } };
export const Error: Story = { args: { ariaLabel: 'Role error: unknown role', isError: true, children: 'unknown role' } };
