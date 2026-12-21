import type { Meta, StoryObj } from '@storybook/react-vite';
import { CustomGroupSectionFork } from './CustomGroupSectionFork.js';

const meta = {
  title: 'dsl-forks/CustomGroupSectionFork',
  component: CustomGroupSectionFork,
  args: {
    groupId: 'g1',
    groupName: 'Reviews',
    tabbable: true,
    into: false,
    open: true,
    headerClassName: 'pl-4',
    headerContent: 'Reviews (2)',
    bodyContent: 'Two agents in this group',
    hasEmptyState: false,
    onKeyDown: () => undefined,
    onHeaderClick: () => undefined,
    dndSectionProps: {},
    dndHeaderProps: {},
    dndEmptyProps: {},
  },
} satisfies Meta<typeof CustomGroupSectionFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {};
export const Closed: Story = { args: { open: false } };
export const EmptyOpen: Story = { args: { hasEmptyState: true, headerContent: 'Reviews (0)', bodyContent: 'Drop an agent here' } };
export const DropTarget: Story = { args: { into: true } };
