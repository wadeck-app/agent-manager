import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonAction } from '@wadeck-app/dsl-ui';
import { ChatMessageToolbar } from './ChatMessageToolbar.js';

const meta = {
  title: 'dsl-forks/ChatMessageToolbar',
  component: ChatMessageToolbar,
  decorators: [(Story) => <div className="group" style={{ position: 'relative', height: 60, width: 320 }}>Hover this message to reveal the toolbar<Story /></div>],
} satisfies Meta<typeof ChatMessageToolbar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithActions: Story = { args: { children: [<ButtonAction key="c" label="Copy" onClick={() => undefined} />, <ButtonAction key="r" label="Retry" onClick={() => undefined} />] } };
export const Empty: Story = { args: { children: null } };
