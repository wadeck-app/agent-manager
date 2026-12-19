import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { PickerPanelWrapper } from './PickerPanelWrapper.js';

const meta = { title: 'dsl-forks/PickerPanelWrapper', component: PickerPanelWrapper } satisfies Meta<typeof PickerPanelWrapper> ;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: <Text text="Folder list" size="sm" /> } };
export const CustomClass: Story = { args: { className: 'h-24 overflow-auto rounded border border-border', children: <Text text="Folder list" size="sm" /> } };
