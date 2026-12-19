import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonAction } from '@wadeck-app/dsl-ui';
import { CollapsedAsideRail } from './CollapsedAsideRail.js';

const meta = { title: 'dsl-forks/CollapsedAsideRail', component: CollapsedAsideRail } satisfies Meta<typeof CollapsedAsideRail>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { ariaLabel: 'Collapsed panel', children: null } };
export const WithButtons: Story = {
  args: { ariaLabel: 'Collapsed panel', children: [<ButtonAction key="a" label="A" onClick={() => undefined} />, <ButtonAction key="b" label="B" onClick={() => undefined} />, <ButtonAction key="c" label="C" onClick={() => undefined} />] },
};
