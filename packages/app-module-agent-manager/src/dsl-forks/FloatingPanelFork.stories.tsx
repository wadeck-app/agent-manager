import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonAction } from '@wadeck-app/dsl-ui';
import { FloatingPanelFork } from './FloatingPanelFork.js';

const meta = { title: 'dsl-forks/FloatingPanelFork', component: FloatingPanelFork, args: { x: 40, y: 40, label: 'Row menu', onClose: () => undefined, children: <ButtonAction label="First action" onClick={() => undefined} /> } } satisfies Meta<typeof FloatingPanelFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Wide: Story = { args: { width: 400 } };
export const OffScreenRepositioned: Story = { args: { x: 99999, y: 99999 } };
