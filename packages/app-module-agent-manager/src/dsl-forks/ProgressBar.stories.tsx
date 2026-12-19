import type { Meta, StoryObj } from '@storybook/react-vite';
import { STATUS_LOOK } from '@/commons/subagentStatusLook.js';
import { ProgressBar } from './ProgressBar.js';

const meta = { title: 'dsl-forks/ProgressBar', component: ProgressBar } satisfies Meta<typeof ProgressBar>;
export default meta;
type Story = StoryObj<typeof meta>;

const MIXED = [
  { status: 'finished', count: 5, look: STATUS_LOOK.finished },
  { status: 'active', count: 2, look: STATUS_LOOK.active },
  { status: 'failed', count: 1, look: STATUS_LOOK.failed },
  { status: 'idle', count: 2, look: STATUS_LOOK.idle },
] as const;

export const Mixed: Story = { args: { segments: MIXED, total: 10, label: '10 sub-agents: 5 finished, 2 active, 1 failed, 2 idle' } };
export const Slim: Story = { args: { segments: MIXED, total: 10, label: '10 sub-agents', slim: true } };
export const AllFinished: Story = { args: { segments: [{ status: 'finished', count: 4, look: STATUS_LOOK.finished }], total: 4, label: '4 sub-agents, all finished' } };
export const Empty: Story = { args: { segments: [], total: 0, label: 'No sub-agents' } };
