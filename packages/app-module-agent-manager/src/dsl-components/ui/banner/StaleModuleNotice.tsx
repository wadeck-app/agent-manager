import { Banner, ButtonAction } from '@wadeck-app/dsl-ui';
import { useModuleStale } from '#dsl-components/data/staleModule.js';

/** Shown when a write was refused twice because the module restarted under the open page (`runAction`): plain words and the way out. */
export function StaleModuleNotice() {
  const stale = useModuleStale();
  if (!stale) {
    return null;
  }
  return (
    <Banner variant="danger">
      The page lost its link with agent-manager (it was restarted). Reload the page, then try the last action again.
      <ButtonAction variant="secondary" label="Reload" onClick={() => window.location.reload()} />
    </Banner>
  );
}
