/**
 * @fork
 * @upstream ActionBannerSlot
 * @lacks a banner wrapper with spinner and text using native elements and Tailwind classes, composable inside a container
 * @considered Banner but it needs to wrap this content and cannot be a slot; Icon with spin prop but needs span container for flex layout
 */
import { Banner } from '@wadeck-app/dsl-ui';
import { LoaderCircle } from 'lucide-react';
import { ACTION_SPINNER } from '../commons/composerConstants.js';

interface OwnedActionBannerForkProps {
  text: string;
}

export function OwnedActionBannerFork({ text }: OwnedActionBannerForkProps) {
  return (
    <div data-owned-action-banner="" role="status">
      <Banner variant="info">
        <span className="flex items-start gap-2">
          <LoaderCircle aria-hidden="true" className={ACTION_SPINNER} />
          <span>{text}</span>
        </span>
      </Banner>
    </div>
  );
}
