import type { Meta, StoryObj } from '@storybook/react-vite';
import { ComposerDropZone } from './ComposerTextarea.js';

const meta = {
  title: 'dsl-forks/ComposerDropZone',
  component: ComposerDropZone,
  args: { dragging: false, onDragOver: () => undefined, onDragLeave: () => undefined, onDrop: () => undefined, children: 'Drop files on this row' },
} satisfies Meta<typeof ComposerDropZone>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};
export const Dragging: Story = { args: { dragging: true } };
