import type { Meta, StoryObj } from '@storybook/react-vite';
import { STATUS_LOOK } from '@/commons/subagentStatusLook.js';
import { StatusChip } from './StatusChip.js';

const meta = { title: 'dsl-forks/StatusChip', component: StatusChip } satisfies Meta<typeof StatusChip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Active: Story = { args: { status: 'active', count: 2, name: '2 active', textClass: STATUS_LOOK.active.text, iconClass: STATUS_LOOK.active.iconClass } };
export const Finished: Story = { args: { status: 'finished', count: 5, name: '5 finished', textClass: STATUS_LOOK.finished.text, iconClass: STATUS_LOOK.finished.iconClass } };
export const Failed: Story = { args: { status: 'failed', count: 1, name: '1 failed', textClass: STATUS_LOOK.failed.text, iconClass: STATUS_LOOK.failed.iconClass } };
export const Idle: Story = { args: { status: 'idle', count: 3, name: '3 idle', textClass: STATUS_LOOK.idle.text, iconClass: STATUS_LOOK.idle.iconClass } };
export const Unknown: Story = { args: { status: 'unknown', count: 1, name: '1 unknown', textClass: STATUS_LOOK.unknown.text, iconClass: STATUS_LOOK.unknown.iconClass } };
export const Vertical: Story = { args: { status: 'finished', count: 5, name: '5 finished', textClass: STATUS_LOOK.finished.text, iconClass: STATUS_LOOK.finished.iconClass, vertical: true } };
