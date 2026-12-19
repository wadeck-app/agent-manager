import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusTokenCounts } from './StatusTokenCounts.js';

const meta = {
  title: 'dsl-forks/StatusTokenCounts',
  component: StatusTokenCounts,
  args: {
    parts: ['12.4k in', '3.1k out'],
    rows: [
      { label: 'Input', value: '12,400' },
      { label: 'Output', value: '3,100' },
    ],
    content: 'Tokens used by the session',
    ariaLabel: '12.4k tokens in, 3.1k tokens out',
  },
} satisfies Meta<typeof StatusTokenCounts>;
export default meta;
type Story = StoryObj<typeof meta>;

export const InAndOut: Story = { args: { tokensInFormatted: '12.4k', tokensOutFormatted: '3.1k' } };
export const InOnly: Story = { args: { tokensInFormatted: '12.4k', tokensOutFormatted: undefined } };
export const OutOnly: Story = { args: { tokensInFormatted: undefined, tokensOutFormatted: '3.1k' } };
