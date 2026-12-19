import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { ProjectLabelFork } from './ProjectLabelFork.js';

const meta = { title: 'dsl-forks/ProjectLabelFork', component: ProjectLabelFork } satisfies Meta<typeof ProjectLabelFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithSecondary: Story = { args: { strong: 'font-semibold', folder: 'agent-manager', secondary: <Text text="packages/app-module-agent-manager" size="xs" /> } };
export const WithoutSecondary: Story = { args: { strong: 'font-semibold', folder: 'agent-manager', secondary: null } };
export const LongFolder: Story = { args: { strong: 'font-semibold', folder: 'a-very-long-project-folder-name-that-gets-truncated-at-sixty-five-percent', secondary: <Text text="main" size="xs" /> } };
