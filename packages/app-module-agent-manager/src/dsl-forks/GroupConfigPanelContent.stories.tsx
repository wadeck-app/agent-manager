import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonAction, Text } from '@wadeck-app/dsl-ui';
import { GroupConfigPanelContent } from './GroupConfigPanelContent.js';

const meta = {
  title: 'dsl-forks/GroupConfigPanelContent',
  component: GroupConfigPanelContent,
  args: { onSubmit: (event) => event.preventDefault(), nameRowChildren: <Text text="Reviews" />, children: <ButtonAction label="Delete group" onClick={() => undefined} /> },
} satisfies Meta<typeof GroupConfigPanelContent>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const NameOnly: Story = { args: { children: null } };
