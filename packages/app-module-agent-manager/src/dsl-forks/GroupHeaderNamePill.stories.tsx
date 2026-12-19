import type { Meta, StoryObj } from '@storybook/react-vite';
import { GroupHeaderNamePill } from './GroupHeaderNamePill.js';

const meta = { title: 'dsl-forks/GroupHeaderNamePill', component: GroupHeaderNamePill } satisfies Meta<typeof GroupHeaderNamePill>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { text: 'Backend', textClass: 'text-hue-blue' } };
export const WithTitle: Story = { args: { text: 'Backend', textClass: 'text-hue-green', title: 'Backend services and their tests' } };
