import { Checkbox } from '@wadeck-app/dsl-ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FoldableGroup } from './FoldableGroup.js';

const meta = {
  title: 'dsl-forks/FoldableGroup',
  component: FoldableGroup,
  args: {
    groupId: 'g1',
    name: 'Reviews',
    expanded: true,
    tabbable: true,
    chevronIcon: 'chevron-down',
    headerClassName: '',
    onClick: () => undefined,
    onKeyDown: () => undefined,
    onContextMenu: () => undefined,
    dndHeaderProps: {},
    dndBlockProps: {},
    headerContent: 'Reviews (2)',
    bodyContent: 'Two agents in this group',
    ariaLabel: 'Reviews agents',
  },
} satisfies Meta<typeof FoldableGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Expanded: Story = {};
export const Collapsed: Story = { args: { expanded: false, chevronIcon: 'chevron-right' } };
export const DraggingAgent: Story = { args: { draggingAgent: true, dndEndProps: {} } };
export const DropAtEnd: Story = { args: { draggingAgent: true, overEnd: true, dndEndProps: {} } };
export const Ungrouped: Story = { args: { groupId: null, name: 'Ungrouped', dataUngrouped: true, headerContent: 'Ungrouped (1)' } };
/** The selection mode: the select-all box comes before the chevron, in the column of the boxes of the rows. */
export const WithLeadingBox: Story = { args: { leading: <Checkbox isolate aria-label="Select all of Reviews" /> } };
