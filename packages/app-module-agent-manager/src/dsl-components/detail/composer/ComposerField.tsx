import { type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react';
import { composerPlaceholder, markerSentence, sendTip } from './composerText.js';
import { AttachButton } from './AttachButton.js';
import { TransportPicker } from './TransportPicker.js';
import { BoltToggle } from './BoltToggle.js';
import { IconButton, HorizontalStack } from '@wadeck-app/dsl-ui';
import { ComposerDropZone, ComposerTextarea } from '../../../dsl-forks/ComposerTextarea.js';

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
}: ComposerFieldProps) {
  return (
    <ComposerDropZone dragging={dragging} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
    <HorizontalStack gap="gap-1" align="items-end" padding="sm">
      <HorizontalStack gap="gap-0" align="items-center" data-composer-slot="">
        <AttachButton imageCount={imageCount} limits={limits} inactive={inactive} disabled={inactive || sending} onFiles={onAttachFiles} />
      </HorizontalStack>
      <ComposerTextarea
        field={field}
        text={text}
        onTextChange={onTextChange}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        displayName={displayName}
        inactive={inactive}
        sending={sending}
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
