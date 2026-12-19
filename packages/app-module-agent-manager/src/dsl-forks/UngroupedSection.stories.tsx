import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { UngroupedSection } from './UngroupedSection.js';

const meta = { title: 'dsl-forks/UngroupedSection', component: UngroupedSection, args: { dndProps: {}, isOver: false } } satisfies Meta<typeof UngroupedSection>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithAgents: Story = { args: { grouping: 'none', searching: false, isEmpty: false, children: <Text text="refactor-auth" size="sm" /> } };
export const ByWorkspace: Story = { args: { grouping: 'workspace', searching: false, isEmpty: false, children: <Text text="refactor-auth" size="sm" /> } };
export const Empty: Story = { args: { grouping: 'none', searching: false, isEmpty: true, children: null } };
export const EmptyWhileSearching: Story = { args: { grouping: 'none', searching: true, isEmpty: true, children: null } };
export const DropTarget: Story = { args: { grouping: 'none', searching: false, isEmpty: true, isOver: true, children: null } };
