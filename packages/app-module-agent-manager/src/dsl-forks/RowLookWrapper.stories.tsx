import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@wadeck-app/dsl-ui';
import { DEFAULT_ROW_LOOK } from '@/dsl-components/logic/rowLook.js';
import { RowLookWrapper } from './RowLookWrapper.js';

const meta = { title: 'dsl-forks/RowLookWrapper', component: RowLookWrapper } satisfies Meta<typeof RowLookWrapper>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultLook: Story = { args: { look: DEFAULT_ROW_LOOK, children: <Text text="A row reading the look variables" /> } };
export const CustomLook: Story = { args: { look: { ...DEFAULT_ROW_LOOK, needs: 'purple', focusOutline: false, focusBar: true }, children: <Text text="A row reading the look variables" /> } };
