import { ButtonAction } from '@wadeck-app/dsl-ui';
import { Banner, Text, VerticalStack } from '#dsl-components/detail/deps.js';
import type { ThreadAnchorState } from './useThreadAnchor.js';

/** What the log says about the `?thread=` link while there is no dialog for it: still looking (muted line), or why there is none (a warning with Close this link). */
export function ThreadLinkNote({ state, onClose }: { state: ThreadAnchorState; onClose: () => void }) {
  if (state.phase === 'searching') {
    return (
      <VerticalStack paddingX="md" paddingTop="md">
        <Text text="Looking for the message of the thread link in the log..." live size="sm" tone="muted" />
      </VerticalStack>
    );
  }
  if (state.phase !== 'missing') {
    return null;
  }
  return (
    <VerticalStack paddingX="md" paddingTop="md">
      <Banner variant="warning" action={<ButtonAction variant="secondary" size="sm" label="Close this link" ariaLabel="Close this link" onClick={onClose} />}>
        {state.text}
      </Banner>
    </VerticalStack>
  );
}
