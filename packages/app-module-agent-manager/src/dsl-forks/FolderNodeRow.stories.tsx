import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonAction } from '@wadeck-app/dsl-ui';
import { FolderNodeRow } from './FolderNodeRow.js';

const meta = {
  title: 'dsl-forks/FolderNodeRow',
  component: FolderNodeRow,
  args: { tabbable: true, headerClassName: '', expanded: false, onClick: () => undefined, onKeyDown: () => undefined, children: 'src', actions: <ButtonAction label="Menu" onClick={() => undefined} />, bodyContent: 'Folder content' },
} satisfies Meta<typeof FolderNodeRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Collapsed: Story = {};
export const Expanded: Story = { args: { expanded: true } };
export const WithDisambiguation: Story = { args: { disambiguationText: 'packages/app/src' } };
