import { IconButton } from '@wadeck-app/dsl-ui';
import { useRef } from 'react';
import { attachCopy } from './composerText.js';
import { ACCEPTED_MIMES } from './imagePipeline.js';

interface AttachButtonProps {
  imageCount: number;
  limits: { maxImages: number; maxImageBytes: number; maxBodyBytes: number } | undefined;
  /** The session cannot receive messages. */
  inactive: boolean;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}

/** The paperclip: opens the file chooser (hidden input) and counts the attached images once there are some. */
export function AttachButton({ imageCount, limits, inactive, disabled, onFiles }: AttachButtonProps) {
  const picker = useRef<HTMLInputElement>(null);
  const copy = attachCopy(limits, imageCount, inactive);
  return (
    <>
      <input
        ref={picker}
        type="file"
        hidden
        multiple
        accept={ACCEPTED_MIMES.join(',')}
        aria-label="Choose images to attach"
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      <IconButton
        variant="ghost"
        aria-label={copy.name}
        tooltip={copy.tip}
        disabled={disabled}
        onClick={() => picker.current?.click()}
        icon="paperclip"
        badge={imageCount > 0 && limits !== undefined ? `${imageCount}/${limits.maxImages}` : undefined}
      />
    </>
  );
}
