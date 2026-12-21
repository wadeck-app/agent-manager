import type { Meta, StoryObj } from '@storybook/react-vite';
import { BitmapCanvas } from './BitmapCanvas.js';

const meta = { title: 'dsl-forks/detail/BitmapCanvas', component: BitmapCanvas } satisfies Meta<typeof BitmapCanvas>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A 1x1 png. */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

/** The thumbnail of a message: a square box, the picture cropped to fill it. */
export const Thumbnail: Story = { args: { imageName: 'Image 1 of 3', mediaType: 'image/png', dataBase64: PNG, fit: 'cover' } };

/** The enlarged view: the whole picture at its own ratio. */
export const Fitted: Story = { args: { imageName: 'Image 1 of 3', mediaType: 'image/png', dataBase64: PNG, fit: 'contain' } };

/** Bytes the browser cannot decode: the box shows the "image off" icon (and tells the page why). */
export const Undecodable: Story = { args: { imageName: 'Image 2 of 3', mediaType: 'image/png', dataBase64: 'bm90IGFuIGltYWdl', fit: 'cover' } };
