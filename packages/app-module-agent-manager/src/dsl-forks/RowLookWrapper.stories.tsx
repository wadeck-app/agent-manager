import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import type { RowLook } from '../commons/rowLookVars.js';
import { RowLookWrapper } from './RowLookWrapper.js';

const meta = { title: 'dsl-forks/RowLookWrapper', component: RowLookWrapper } satisfies Meta<typeof RowLookWrapper>;
export default meta;
type Story = StoryObj<typeof meta>;

// A fork imports from commons only: the look is written out here, as the fork receives it.
const DEFAULT_LOOK: RowLook = {
  needs: 'red',
  flag: 'orange',
  unread: 'accent',
  focusBg: 'gradient',
  focusBar: false,
  focusOutline: true,
  focusColor: 'gold',
  gradientColor: 'gold',
  boldActive: false,
  dimIdle: false,
};

export const DefaultLook: Story = { args: { look: DEFAULT_LOOK, children: <Text text="A row reading the look variables" /> } };
export const CustomLook: Story = { args: { look: { ...DEFAULT_LOOK, needs: 'purple', focusOutline: false, focusBar: true }, children: <Text text="A row reading the look variables" /> } };
