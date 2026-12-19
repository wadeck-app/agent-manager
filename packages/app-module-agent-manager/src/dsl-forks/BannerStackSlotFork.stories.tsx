import type { Meta, StoryObj } from '@storybook/react-vite';
import { BannerStackSlotFork } from './BannerStackSlotFork.js';

const meta = { title: 'dsl-forks/BannerStackSlotFork', component: BannerStackSlotFork } satisfies Meta<typeof BannerStackSlotFork>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { children: null } };
export const OneBanner: Story = { args: { children: 'A single banner message' } };
export const ManyBanners: Story = {
  args: { children: Array.from({ length: 12 }, (_, i) => <div key={i}>Banner message {i + 1}</div>) },
  decorators: [(Story) => <div style={{ display: 'flex', flexDirection: 'column', height: 200 }}><Story /></div>],
};
