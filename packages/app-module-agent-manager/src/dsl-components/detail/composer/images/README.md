# images

Images attached to the message being written.

- `types.ts` - `AttachedImage`: what POST /reply gets and the decoded size.
- `AttachButton.tsx` - the paperclip: opens the file chooser and counts the images.
- `ImageThumbs.tsx` - the thumbnails with their size and a remove button.
- `Thumb.tsx` - the preview of one image, drawn on a canvas (a data: or blob: URL would be blocked by the content-security policy).
- `useAttachImages.ts` - adds files one after the other, each within what the others left of the request.
- `imagePipeline.ts` - turns a file into an attachment that fits a byte budget, re-encoding it smaller if needed.
- `limits.ts` - base64 length and the size limits.
- `imagePipeline.test.ts` - `prepareImage`.
- `limits.test.ts` - the limits.
