import type { Meta, StoryObj } from '@storybook/react-vite';
import { HandOverIconSvg } from './HandOverIconSvg.js';

const meta = { title: 'dsl-forks/HandOverIconSvg', component: HandOverIconSvg } satisfies Meta<typeof HandOverIconSvg>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FreeTerminal: Story = { args: { state: 'free', target: 'hc' } };
export const BusyTerminal: Story = { args: { state: 'busy', target: 'hc' } };
export const UnknownWeb: Story = { args: { state: 'unknown', target: 'stream-json' } };
export const Large: Story = { args: { state: 'free', target: 'stream-json', className: 'h-10 w-10' } };
