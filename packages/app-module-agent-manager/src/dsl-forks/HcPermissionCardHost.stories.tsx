import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { HcPermissionCardHost } from './HcPermissionCardHost.js';

const meta = { title: 'dsl-forks/HcPermissionCardHost', component: HcPermissionCardHost } satisfies Meta<typeof HcPermissionCardHost>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithPrompt: Story = {
  args: {
    hasBody: true,
    hasPrompt: true,
    feedbackContent: <Text text="Waiting for your answer in the terminal." size="xs" />,
    promptContent: <Text text="Allow the agent to run npm test?" size="sm" />,
  },
};
export const FeedbackOnly: Story = {
  args: { hasBody: true, hasPrompt: false, feedbackContent: <Text text="Permission granted." size="xs" />, promptContent: null },
};
export const Hidden: Story = { args: { hasBody: false, hasPrompt: false, feedbackContent: null, promptContent: null } };
