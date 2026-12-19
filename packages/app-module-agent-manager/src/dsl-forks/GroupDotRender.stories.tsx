import type { Meta, StoryObj } from '@storybook/react-vite';
import { GroupDotRender } from './GroupDotRender.js';

const meta = { title: 'dsl-forks/GroupDotRender', component: GroupDotRender } satisfies Meta<typeof GroupDotRender>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Blue: Story = { args: { color: 'blue' } };
export const Green: Story = { args: { color: 'green' } };
export const Yellow: Story = { args: { color: 'yellow' } };
export const Orange: Story = { args: { color: 'orange' } };
export const Red: Story = { args: { color: 'red' } };
export const Purple: Story = { args: { color: 'purple' } };
export const Cyan: Story = { args: { color: 'cyan' } };
export const Gray: Story = { args: { color: 'gray' } };
export const NoColor: Story = { args: { color: null } };
