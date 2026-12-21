import { type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react';
import { composerPlaceholder, markerSentence, sendTip } from './composerText.js';
import { AttachButton } from './AttachButton.js';
import { TransportPicker } from './TransportPicker.js';
import { BoltToggle } from './BoltToggle.js';
import { IconButton, HorizontalStack, FieldTextarea } from '@wadeck-app/dsl-ui';
import { ComposerDropZone } from '@/dsl-forks/ComposerTextarea.js';

export interface ComposerFieldProps {
  field: React.RefObject<HTMLTextAreaElement | null>;
  dragging: boolean;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  imageCount: number;
  limits: any;
  inactive: boolean;
  sending: boolean;
  onAttachFiles: (files: File[]) => void;
  text: string;
  onTextChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  displayName: string;
  resuming: boolean;
  interruptArmed: boolean;
  shortHint: boolean;
  sessionId: string;
  status: any;
  onTransportChange: () => void;
  onMenuOpenChange: (open: boolean) => void;
  priority: 'next' | 'now';
  onPriorityChange: (priority: 'next' | 'now') => void;
  waitingReason: string | undefined;
  attaching: number;
  marker: any;
  onSend: () => void;
  /** Next to the paperclip: the history button of the A/B test my-messages (nothing for the variant off). */
  leading?: React.ReactNode;
}

export function ComposerField({
  field,
  dragging,
  onDragOver,
  onDragLeave,
  onDrop,
  imageCount,
  limits,
  inactive,
  sending,
  onAttachFiles,
  text,
  onTextChange,
  onKeyDown,
  onPaste,
  displayName,
  resuming,
  interruptArmed,
  shortHint,
  sessionId,
  status,
  onTransportChange,
  onMenuOpenChange,
  priority,
  onPriorityChange,
  waitingReason,
  attaching,
  marker,
  onSend,
  leading,
}: ComposerFieldProps) {
  return (
    <ComposerDropZone dragging={dragging} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
    {/* itemSizes: only the textarea (2nd child) takes the free width; the others stay unwrapped, so each slot is still a direct child of the row. */}
    <HorizontalStack gap="gap-1" align="items-end" padding="sm" itemSizes={[undefined, 'flex', undefined, undefined, undefined]}>
      <HorizontalStack gap="gap-0" align="items-center" data-composer-slot="">
        <AttachButton imageCount={imageCount} limits={limits} inactive={inactive} disabled={inactive || sending} onFiles={onAttachFiles} />
        {leading}
      </HorizontalStack>
      <FieldTextarea
        label={`Message to ${displayName}`}
        hideLabel
        bare
        autoGrow
        elementRef={field}
        data-agent-composer=""
        value={text}
        onChange={onTextChange}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        readOnly={sending}
        disabled={inactive}
        placeholder={composerPlaceholder({ resuming, inactive, interruptArmed, short: shortHint })}
      />
      <HorizontalStack gap="gap-0" align="items-center" data-composer-slot="" data-composer-transport="">
        <TransportPicker sessionId={sessionId} status={status} onChanged={onTransportChange} onOpenChange={onMenuOpenChange} />
      </HorizontalStack>
      <HorizontalStack gap="gap-0" align="items-center" data-composer-slot="">
        <BoltToggle priority={priority} onChange={onPriorityChange} disabled={inactive || sending} />
      </HorizontalStack>
      <HorizontalStack gap="gap-0" align="items-center" data-composer-slot="">
        <IconButton
          icon={interruptArmed ? 'zap' : 'send-horizontal'}
          aria-label={interruptArmed ? 'Send and interrupt now' : 'Send'}
          variant={interruptArmed ? 'danger' : 'primary'}
          tooltip={sendTip({ waiting: waitingReason !== undefined, attaching: attaching > 0, interruptArmed, markerTip: markerSentence(marker) })}
          disabled={inactive || sending || attaching > 0 || waitingReason !== undefined}
          {...(waitingReason === undefined ? {} : { disabledReason: waitingReason })}
          loading={sending}
          onClick={onSend}
        />
      </HorizontalStack>
    </HorizontalStack>
    </ComposerDropZone>
  );
}
