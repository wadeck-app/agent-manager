import type { ComponentProps } from 'react';
import { Banner, HorizontalStack, Icon, Text, OWNED_ACTION_TEXT, StackedBanner, type OwnedAction } from '../deps.js';
import type { ComposerBlock } from './composerBlock.js';
import { DIALOG_OPEN_NOTE, slashCommandNote } from './composerText.js';

interface ComposerBannersProps {
  block: ComposerBlock | undefined;
  /** The transports are not known and the block is a failure: the banner offers a retry. */
  onRetry: NonNullable<ComponentProps<typeof StackedBanner>['action']>['onClick'] | undefined;
  problems: readonly string[];
  notes: readonly string[];
  /** The action of the header in flight (hand-over, resume, stop, interrupt). */
  action: OwnedAction | undefined;
  /** The Claude Code command the draft starts with ('' for none): said before the send that it is sent as text and not run. */
  slashCommand?: string;
  /** Claude Code reports a dialog open in the terminal. */
  dialogOpen?: boolean;
}

/** Everything said above the field: why sending is blocked, what went wrong, what to know about the last send, the action in flight. */
export function ComposerBanners({ block, onRetry, problems, notes, action, slashCommand = '', dialogOpen = false }: ComposerBannersProps) {
  return (
    <>
      {/* 'checking' is transient and ends well most of the time: Send stays disabled meanwhile, a banner would only flash. Only a real block is said. */}
      {block?.kind === 'blocked' ? (
        <StackedBanner id="composer-block" variant="warning" text={block.text} action={onRetry !== undefined ? { label: 'Retry', onClick: onRetry } : undefined} />
      ) : null}
      {problems.map((problem) => (
        <Banner key={problem} variant="danger">
          {problem}
        </Banner>
      ))}
      {notes.map((note) => (
        <Banner key={note} variant="info">
          {note}
        </Banner>
      ))}
      {slashCommand === '' ? null : (
        <Banner variant="warning" data={{ 'slash-command-note': '' }}>
          {slashCommandNote(slashCommand)}
        </Banner>
      )}
      {dialogOpen ? (
        <Banner variant="warning" data={{ 'dialog-open-note': '' }}>
          {DIALOG_OPEN_NOTE}
        </Banner>
      ) : null}
      {action === undefined ? null : (
        <Banner variant="info" data={{ "owned-action-banner": "" }}>
          <HorizontalStack gap="gap-2" align="items-start">
            <Icon name="loader-circle" size="sm" spin />
            <Text text={OWNED_ACTION_TEXT[action]} />
          </HorizontalStack>
        </Banner>
      )}
    </>
  );
}
