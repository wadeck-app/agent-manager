import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { SearchPanelAndField } from './SearchResultsPanel.js';

const meta = {
  title: 'dsl-forks/SearchResultsPanel',
  component: SearchPanelAndField,
  args: { onKeyDown: () => undefined, searchFieldChildren: <Text text="Search field goes here" size="sm" /> },
} satisfies Meta<typeof SearchPanelAndField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithResults: Story = { args: { children: [<Text key="a" text="agent-manager" size="sm" />, <Text key="b" text="dsl-view" size="sm" />] } };
export const NoResults: Story = { args: { children: <Text text="No match." size="sm" /> } };
