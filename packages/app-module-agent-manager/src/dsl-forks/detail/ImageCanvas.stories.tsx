import type { Meta, StoryObj } from '@storybook/react-vite';
import { ImageCanvas } from './ImageCanvas.js';

const meta = { title: 'dsl-forks/detail/ImageCanvas', component: ImageCanvas } satisfies Meta<typeof ImageCanvas>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { imageName: 'screenshot.png', width: 160, height: 112 } };
