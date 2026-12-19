import type { Meta, StoryObj } from '@storybook/react-vite';
import { FoldedTextFork } from './FoldedTextFork.js';

const LONG = 'This is a long message that goes on and on so that it passes the fold limit and is clamped to two lines when it is closed. '.repeat(4);

const meta = { title: 'dsl-forks/FoldedTextFork', component: FoldedTextFork, args: { text: 'A short text', foldAt: 100, open: false } } satisfies Meta<typeof FoldedTextFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Short: Story = {};
export const LongFolded: Story = { args: { text: LONG } };
export const LongOpen: Story = { args: { text: LONG, open: true } };
export const WithResultLine: Story = { args: { text: LONG, line: 'Result: 3 files changed' } };
