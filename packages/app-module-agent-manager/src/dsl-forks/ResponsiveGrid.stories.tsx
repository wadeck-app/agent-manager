import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { ResponsiveGrid } from './ResponsiveGrid.js';

const CELLS = [<Text key="a" text="Cell A" />, <Text key="b" text="Cell B" />, <Text key="c" text="Cell C" />];

const meta = { title: 'dsl-forks/ResponsiveGrid', component: ResponsiveGrid, args: { children: CELLS } } satisfies Meta<typeof ResponsiveGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TwoColumns: Story = {};
export const OneColumn: Story = { args: { columns: 1 } };
export const ThreeColumns: Story = { args: { columns: 3 } };
export const WideBreakpoint: Story = { args: { breakpoint: '2xl' } };
