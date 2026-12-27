# composer

The reply box under the log: one instance per session.

- `images/` - attaching images: picker, thumbnails, the re-encode pipeline and the size limits.
- `transport/` - the transport of a send and the status that says how it delivers.
- `send/` - sending a message, retrying it, following its delivery, and the priority toggle.
- `draft/` - what the user was writing, kept per session.
- `Composer.tsx` - the message box; one instance per session (keyed).
- `ComposerBody.tsx` - the body of the box: field, banners and controls.
- `ComposerField.tsx` - the text field.
- `ComposerBanners.tsx` - everything said above the field: why sending is blocked, what went wrong, the action in flight.
- `composerBlock.ts` - why the composer cannot send, or undefined when it can.
- `composerText.ts` - the texts of the box: the marker sentence, the placeholder, the dialog-open and slash-command notes.
- `composerLook.ts` - the look constants of the box, re-exported from `commons`.
- `useComposerHandlers.ts` - the handlers the body wires to the field and buttons.
- `Composer.test.tsx` - the keyboard.
- `ComposerBanners.test.tsx` - the banners.
- `composerBlock.test.ts` - the block reasons.
- `composerText.test.ts` - `dialogOpenOf`.
- `ownedActionBanner.test.tsx` - the banner of an action in flight above the send row.
- `useHereFlicker.test.tsx` - the Use here button.
