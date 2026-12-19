import type { Meta, StoryObj } from '@storybook/react-vite';
import { AsidePanelShell } from './AsidePanelShell.js';

const meta = { title: 'dsl-forks/AsidePanelShell', component: AsidePanelShell } satisfies Meta<typeof AsidePanelShell>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DesktopNarrow: Story = { args: { ariaLabel: 'Details', phone: false, wide: false, children: 'Narrow desktop aside' } };
export const DesktopWide: Story = { args: { ariaLabel: 'Details', phone: false, wide: true, children: 'Wide desktop aside' } };
export const PhoneFloating: Story = {
  args: { ariaLabel: 'Details', phone: true, wide: false, children: 'Floating phone aside' },
  decorators: [(Story) => <div style={{ position: 'relative', height: 200, width: 360 }}><Story /></div>],
};
