import type { Meta, StoryObj } from '@storybook/react-vite';
import { TruncatedName } from './TruncatedName.js';

const meta = { title: 'dsl-forks/TruncatedName', component: TruncatedName } satisfies Meta<typeof TruncatedName>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Short: Story = { args: { children: 'agent-manager' } };
export const Long: Story = { args: { children: 'a-very-long-folder-name-that-does-not-fit-in-the-width-of-its-container-and-gets-cut' } };
