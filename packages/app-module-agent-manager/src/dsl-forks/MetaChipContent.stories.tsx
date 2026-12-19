import type { Meta, StoryObj } from '@storybook/react-vite';
import { MetaChipContent } from './MetaChipContent.js';

const meta = { title: 'dsl-forks/MetaChipContent', component: MetaChipContent } satisfies Meta<typeof MetaChipContent>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Diff: Story = {
  args: { chip: { id: 'diff', parts: [{ text: '+42', tone: 'add' }, { text: '-7', tone: 'remove' }], label: '42 lines added, 7 removed' } },
};
export const Failure: Story = { args: { chip: { id: 'tests', parts: [{ text: '3 failed', tone: 'fail' }], label: '3 tests failed' } } };
export const Warning: Story = { args: { chip: { id: 'warn', parts: [{ text: 'stale', tone: 'warn' }], label: 'The branch is stale' } } };
export const Plain: Story = { args: { chip: { id: 'branch', parts: [{ text: 'main' }], label: 'Branch main' } } };
