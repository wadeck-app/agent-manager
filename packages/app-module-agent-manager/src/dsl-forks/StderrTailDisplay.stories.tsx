import type { Meta, StoryObj } from '@storybook/react-vite';
import { StderrTailDisplay } from './StderrTailDisplay.js';

const meta = { title: 'dsl-forks/StderrTailDisplay', component: StderrTailDisplay } satisfies Meta<typeof StderrTailDisplay>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ShortError: Story = { args: { stderrTail: 'error: pathspec "feature" did not match any file known to git' } };
export const LongOutput: Story = { args: { stderrTail: Array.from({ length: 30 }, (_, index) => `warning: line ${index + 1} of the compiler output`).join('\n') } };
