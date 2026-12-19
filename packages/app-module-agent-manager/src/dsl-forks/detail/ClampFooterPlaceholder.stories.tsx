import type { Meta, StoryObj } from '@storybook/react-vite';
import { ClampFooterPlaceholder } from './ClampFooterPlaceholder.js';

const meta = { title: 'dsl-forks/detail/ClampFooterPlaceholder', component: ClampFooterPlaceholder } satisfies Meta<typeof ClampFooterPlaceholder>;
export default meta;
type Story = StoryObj<typeof meta>;

// Empty on purpose: the placeholder is hidden until something is put in it.
export const Empty: Story = { args: { setRef: () => undefined } };
