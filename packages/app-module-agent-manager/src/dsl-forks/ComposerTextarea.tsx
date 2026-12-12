/**
 * @fork
 * @upstream MultilineInput
 * @lacks a textarea with constrained max-height (8 lines before scrolling), one-line min-height aligned with button slots, transparent bg, and a drag-over drop container around the whole row
 * @considered FieldText, FieldTextarea
 */

import { type ClipboardEvent, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import { COMPOSER_TEXTAREA } from '../commons/composerConstants.js';

export interface ComposerTextareaProps {
  field: React.RefObject<HTMLTextAreaElement | null>;
  text: string;
  onTextChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  displayName: string;
  inactive: boolean;
  sending: boolean;
  placeholder: string;
}

export interface ComposerDropZoneProps {
  dragging: boolean;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

/** Drag-and-drop container of the whole field row (the row, not the textarea alone, is the drop target). */
export function ComposerDropZone({ dragging, onDragOver, onDragLeave, onDrop, children }: ComposerDropZoneProps) {
  return (
    <div onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} data-drag-container="" data-dragging={dragging ? 'true' : undefined}>
      {children}
    </div>
  );
}

/** The textarea: it must stay a direct child of the row so it bottom-aligns with the button slots. */
export function ComposerTextarea({ field, text, onTextChange, onKeyDown, onPaste, displayName, inactive, sending, placeholder }: ComposerTextareaProps) {
  return (
    <textarea
      ref={field}
      data-agent-composer
      rows={1}
      value={text}
      readOnly={sending}
      disabled={inactive}
      aria-label={`Message to ${displayName}`}
      placeholder={placeholder}
      onChange={(event) => onTextChange(event.target.value)}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      className={COMPOSER_TEXTAREA}
    />
  );
}
