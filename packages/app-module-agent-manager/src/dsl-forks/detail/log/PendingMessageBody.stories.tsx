import type { Meta, StoryObj } from '@storybook/react-vite';
import { PendingMessageBody } from './PendingMessageBody.js';

const BASE = { messageId: 'm1', sessionId: 's1', text: 'Please run the tests again.', imageCount: 0, sentAt: 1_700_000_000_000 } as const;

const meta = { title: 'dsl-forks/detail/log/PendingMessageBody', component: PendingMessageBody } satisfies Meta<typeof PendingMessageBody>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Sending: Story = { args: { message: { ...BASE, state: 'sending' }, problem: false } };
export const ImagesOnly: Story = { args: { message: { ...BASE, text: '', imageCount: 2, state: 'delivered' }, problem: false } };
export const Failed: Story = { args: { message: { ...BASE, state: 'failed', error: 'The daemon did not answer. Check that it is running.' }, problem: true } };
