import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { NamedPanelFork } from './NamedPanelFork.js';

const meta = { title: 'dsl-forks/NamedPanelFork', component: NamedPanelFork } satisfies Meta<typeof NamedPanelFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Focusable: Story = { args: { mark: { 'data-am-panel': 'sessions' }, focusable: true, children: <Text text="Panel content" /> } };
export const NotFocusable: Story = { args: { mark: { 'data-am-panel': 'sessions' }, focusable: false, children: <Text text="Panel content" /> } };
