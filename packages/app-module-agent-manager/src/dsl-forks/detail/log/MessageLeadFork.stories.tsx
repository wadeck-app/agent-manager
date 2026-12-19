import type { Meta, StoryObj } from '@storybook/react-vite';
import { MessageLeadFork } from './MessageLeadFork.js';

const meta = { title: 'dsl-forks/detail/log/MessageLeadFork', component: MessageLeadFork } satisfies Meta<typeof MessageLeadFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const UserTerminal: Story = { args: { prefix: '>', layout: 'terminal', role: 'user' } };
export const AssistantTerminal: Story = { args: { prefix: '*', layout: 'terminal', role: 'assistant' } };
export const UserRule: Story = { args: { prefix: '>', layout: 'rule', role: 'user' } };
export const AssistantBubbles: Story = { args: { prefix: '*', layout: 'bubbles', role: 'assistant' } };
export const AssistantClaudeAi: Story = { args: { prefix: '*', layout: 'claude-ai', role: 'assistant' } };
