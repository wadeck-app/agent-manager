import type { Meta, StoryObj } from '@storybook/react-vite';
import { DensityControlTrigger } from './DensityControlTrigger.js';

const meta = { title: 'dsl-forks/DensityControlTrigger', component: DensityControlTrigger, args: { problem: '', open: false, onClick: () => undefined } } satisfies Meta<typeof DensityControlTrigger>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};
export const Open: Story = { args: { open: true } };
export const WithProblem: Story = { args: { problem: 'The saved size is out of range' } };
