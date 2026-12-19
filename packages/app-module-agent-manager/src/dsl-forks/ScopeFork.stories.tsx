import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { ScopeFork } from './ScopeFork.js';

const meta = { title: 'dsl-forks/ScopeFork', component: ScopeFork, args: { children: <Text text="Text sized by the density of the scope" /> } } satisfies Meta<typeof ScopeFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Small: Story = { args: { density: 's' } };
export const Medium: Story = { args: { density: 'm' } };
export const MediumLarge: Story = { args: { density: 'ml' } };
export const Large: Story = { args: { density: 'l' } };
