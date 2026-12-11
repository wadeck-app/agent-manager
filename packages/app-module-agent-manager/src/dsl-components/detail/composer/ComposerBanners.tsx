import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Banner, OWNED_ACTION_TEXT, StackedBanner, type OwnedAction } from '../deps.js';
import type { ComposerBlock } from './composerBlock.js';
import { ACTION_SPINNER } from './composerLook.js';

interface ComposerBannersProps {
  block: ComposerBlock | undefined;
  /** The transports are not known and the block is a failure: the banner offers a retry. */
  onRetry: NonNullable<ComponentProps<typeof StackedBanner>['action']>['onClick'] | undefined;
  problems: readonly string[];
  notes: readonly string[];
  /** The action of the header in flight (hand-over, resume, stop, interrupt). */
  action: OwnedAction | undefined;
}

/** Everything said above the field: why sending is blocked, what went wrong, what to know about the last send, the action in flight. */
export function ComposerBanners({ block, onRetry, problems, notes, action }: ComposerBannersProps) {
  return (
    <>
      {block !== undefined && block.kind !== 'resuming' ? (
        <StackedBanner id="composer-block" variant={block.kind === 'checking' ? 'info' : 'warning'} text={block.text} action={block.kind === 'blocked' && onRetry !== undefined ? { label: 'Retry', onClick: onRetry } : undefined} />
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
      {action === undefined ? null : (
        <div data-owned-action-banner="" role="status">
          <Banner variant="info">
            <span className="flex items-start gap-2">
              <LoaderCircle aria-hidden="true" className={ACTION_SPINNER} />
              <span>{OWNED_ACTION_TEXT[action]}</span>
            </span>
          </Banner>
        </div>
      )}
    </>
  );
}
