import type { Meta, StoryObj } from '@storybook/react-vite';
import { DetailLogAreaFork } from './DetailLogAreaFork.js';

const meta = { title: 'dsl-forks/DetailLogAreaFork', component: DetailLogAreaFork } satisfies Meta<typeof DetailLogAreaFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { children: null } };
export const WithLog: Story = { args: { children: ['Step 1 started', 'Step 1 done', 'Step 2 started'].map((line) => <div key={line}>{line}</div>) } };
