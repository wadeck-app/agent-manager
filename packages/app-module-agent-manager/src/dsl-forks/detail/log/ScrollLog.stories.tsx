import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonAction, Text } from '@wadeck-app/dsl-ui';
import { ScrollLog } from './ScrollLog.js';

const meta = {
  title: 'dsl-forks/detail/log/ScrollLog',
  component: ScrollLog,
  args: { ariaLabel: 'Session log', onScroll: () => undefined, children: <Text text="A log row" /> },
  decorators: [(Story) => <div style={{ height: 240, display: 'flex' }}><Story /></div>],
} satisfies Meta<typeof ScrollLog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithBottomButton: Story = { args: { bottomButton: <ButtonAction label="Jump to latest" variant="secondary" size="sm" onClick={() => undefined} /> } };
