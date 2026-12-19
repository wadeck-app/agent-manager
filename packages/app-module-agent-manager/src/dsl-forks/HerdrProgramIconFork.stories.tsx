import type { Meta, StoryObj } from '@storybook/react-vite';
import { HerdrProgramIconFork } from './HerdrProgramIconFork.js';

const meta = { title: 'dsl-forks/HerdrProgramIconFork', component: HerdrProgramIconFork } satisfies Meta<typeof HerdrProgramIconFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ClaudeCode: Story = { args: { claude: true, label: 'Claude Code' } };
export const OtherProgram: Story = { args: { claude: false, label: 'Terminal program' } };
