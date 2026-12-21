import type { Meta, StoryObj } from '@storybook/react-vite';
import { BitmapCanvas } from './BitmapCanvas.js';
import { ThumbButton } from './ThumbButton.js';

const meta = { title: 'dsl-forks/detail/ThumbButton', component: ThumbButton } satisfies Meta<typeof ThumbButton>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A 1x1 png. */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

/** The thumbnail of an image of a message, ready to open. */
export const Loaded: Story = {
  args: { label: 'Enlarge Image 1 of 3', tooltip: 'Image 1 of 3', onClick: () => undefined, children: <BitmapCanvas imageName="Image 1 of 3" mediaType="image/png" dataBase64={PNG} fit="cover" /> },
};

/** The picture cannot be drawn: the box keeps its size and shows the icon. */
export const Undecodable: Story = {
  args: { label: 'Enlarge Image 2 of 3', tooltip: 'Image 2 of 3', onClick: () => undefined, children: <BitmapCanvas imageName="Image 2 of 3" mediaType="image/png" dataBase64="bm90IGFuIGltYWdl" fit="cover" /> },
};
