import type { Meta, StoryObj } from '@storybook/react-vite';
import { ImageStrip, type StripItem } from './ImageStrip.js';

const meta = { title: 'dsl-forks/detail/ImageStrip', component: ImageStrip } satisfies Meta<typeof ImageStrip>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A 1x1 png. */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const ready = (label: string): StripItem => ({ state: 'ready', label, mediaType: 'image/png', dataBase64: PNG, tooltip: label });
const noop = (): void => undefined;

export const Loading: Story = { args: { items: [{ state: 'loading', label: 'Image 1 of 2' }, { state: 'loading', label: 'Image 2 of 2' }], onOpen: noop, onUndrawable: noop } };

export const Loaded: Story = { args: { items: [ready('Image 1 of 3'), ready('Image 2 of 3'), ready('Image 3 of 3')], onOpen: noop, onUndrawable: noop } };

/** The file is gone from the transcript: the line names the reason and the recorded source file. */
export const MissingFile: Story = {
  args: {
    items: [ready('Image 1 of 2'), { state: 'failed', label: 'Image 2 of 2', reason: 'The line holds no image number 2 of a message. Claude Code recorded this source file for it: %TEMP%\\claude\\abc\\images\\2.png (agent-manager never opens it). The transcript may have been rewritten: reload the log.' }],
    onOpen: noop,
    onUndrawable: noop,
  },
};

export const TooLarge: Story = {
  args: { items: [{ state: 'failed', label: 'Image 1 of 1', reason: 'This image is 9437184 bytes, over the 8388608 bytes the log shows. The transcript records no source file for it. Open the file in an image viewer.' }], onOpen: noop, onUndrawable: noop },
};

/** One readable, one loading, one unreadable: the three states together. */
export const Mixed: Story = {
  args: { items: [ready('Image 1 of 3'), { state: 'loading', label: 'Image 2 of 3' }, { state: 'failed', label: 'Image 3 of 3', reason: 'The data of this image is not a png file. The transcript records no source file for it. The transcript line may be damaged: reload the log.' }], onOpen: noop, onUndrawable: noop },
};
