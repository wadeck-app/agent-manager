import type { Meta, StoryObj } from '@storybook/react-vite';
import { HighlightFork } from './HighlightFork.js';

const meta = { title: 'dsl-forks/HighlightFork', component: HighlightFork } satisfies Meta<typeof HighlightFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SingleMatch: Story = { args: { parts: [{ text: 'agent-', lit: false }, { text: 'man', lit: true }, { text: 'ager', lit: false }] } };
export const FuzzyMatches: Story = { args: { parts: [{ text: 'a', lit: true }, { text: 'gent-', lit: false }, { text: 'm', lit: true }, { text: 'anager', lit: false }] } };
export const NoMatch: Story = { args: { parts: [{ text: 'agent-manager', lit: false }] } };
