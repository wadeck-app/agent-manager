import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChatMessageRow } from './ChatMessageRow.js';

const meta = {
  title: 'dsl-forks/ChatMessageRow',
  component: ChatMessageRow,
  args: { role: 'user', layout: 'bubbles', interrupted: false, muted: false, highlighted: false, surfaceProps: {}, children: 'Hello, can you check the build?' },
} satisfies Meta<typeof ChatMessageRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const UserBubbles: Story = {};
export const AssistantBubbles: Story = { args: { role: 'assistant', children: 'The build passes.' } };
export const UserRule: Story = { args: { layout: 'rule' } };
export const AssistantRule: Story = { args: { role: 'assistant', layout: 'rule', children: 'The build passes.' } };
export const UserClaudeAi: Story = { args: { layout: 'claude-ai' } };
export const AssistantClaudeAi: Story = { args: { role: 'assistant', layout: 'claude-ai', children: 'The build passes.' } };
export const UserTerminal: Story = { args: { layout: 'terminal' } };
export const AssistantTerminal: Story = { args: { role: 'assistant', layout: 'terminal', children: 'The build passes.' } };
export const Interrupted: Story = { args: { interrupted: true } };
export const Muted: Story = { args: { muted: true } };
export const Highlighted: Story = { args: { highlighted: true } };
export const WithSurfaceProps: Story = { args: { surfaceProps: { 'data-surface': 'message' } } };

export const UserMirror: Story = { args: { layout: 'mirror' } };
export const AssistantMirror: Story = { args: { role: 'assistant', layout: 'mirror', children: 'The build passes.' } };
