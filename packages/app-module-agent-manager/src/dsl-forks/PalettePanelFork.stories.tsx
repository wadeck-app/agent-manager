import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { PalettePanelFork } from './PalettePanelFork.js';

const meta = { title: 'dsl-forks/PalettePanelFork', component: PalettePanelFork } satisfies Meta<typeof PalettePanelFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: <Text text="Picker entries" size="sm" /> } };
