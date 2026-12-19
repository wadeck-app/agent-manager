import type { Meta, StoryObj } from '@storybook/react-vite';
import { Icon } from '@wadeck-app/dsl-ui';
import { SelectedAgentRing } from './SelectedAgentRing.js';

const meta = { title: 'dsl-forks/SelectedAgentRing', component: SelectedAgentRing } satisfies Meta<typeof SelectedAgentRing>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { ariaLabel: 'Selected agent', children: <Icon name="arrow-up" /> } };
