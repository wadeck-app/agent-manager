import { ButtonFile } from '@wadeck-app/dsl-ui';
import { attachCopy } from '../composerText.js';
import { ACCEPTED_MIMES } from './imagePipeline.js';

interface AttachButtonProps {
  imageCount: number;
  limits: { maxImages: number; maxImageBytes: number; maxBodyBytes: number } | undefined;
  /** The session cannot receive messages. */
  inactive: boolean;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}

/** The paperclip: opens the file chooser and counts the attached images once there are some. */
export function AttachButton({ imageCount, limits, inactive, disabled, onFiles }: AttachButtonProps) {
  const copy = attachCopy(limits, imageCount, inactive);
  return (
    <ButtonFile
      iconOnly
      label={copy.name}
      tooltip={copy.tip}
      badge={imageCount > 0 && limits !== undefined ? `${imageCount}/${limits.maxImages}` : undefined}
      accept={[...ACCEPTED_MIMES]}
      multiple
      disabled={disabled}
      inputLabel="Choose images to attach"
      onFiles={onFiles}
    />
  );
}
