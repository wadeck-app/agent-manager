import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonAction } from '@wadeck-app/dsl-ui';
import { FloatingActionBar } from './FloatingActionBar.js';

const meta = {
  title: 'dsl-forks/FloatingActionBar',
  component: FloatingActionBar,
  args: {
    visible: true,
    shown: true,
    before: '3 selected',
    actions: [<ButtonAction key="a" label="Archive" onClick={() => undefined} />, <ButtonAction key="d" label="Delete" onClick={() => undefined} />],
    trailing: <ButtonAction label="Close" onClick={() => undefined} />,
    left: '0px',
    bottom: 24,
    ariaLabel: 'Batch actions',
  },
} satisfies Meta<typeof FloatingActionBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Shown: Story = {};
export const Entering: Story = { args: { shown: false } };
export const Hidden: Story = { args: { visible: false } };
