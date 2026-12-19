import type { Meta, StoryObj } from '@storybook/react-vite';
import { StateLight } from './StateLight.js';

const meta = { title: 'dsl-forks/StateLight', component: StateLight } satisfies Meta<typeof StateLight>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Dot: Story = { args: { kind: 'dot' } };
export const Ring: Story = { args: { kind: 'ring' } };
export const Pill: Story = { args: { kind: 'pill' } };
