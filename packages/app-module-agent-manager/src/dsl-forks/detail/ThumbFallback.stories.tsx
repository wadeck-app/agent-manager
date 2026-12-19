import type { Meta, StoryObj } from '@storybook/react-vite';
import { ThumbFallback } from './ThumbFallback.js';

const meta = { title: 'dsl-forks/detail/ThumbFallback', component: ThumbFallback } satisfies Meta<typeof ThumbFallback>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { imageName: 'screenshot.png' } };
