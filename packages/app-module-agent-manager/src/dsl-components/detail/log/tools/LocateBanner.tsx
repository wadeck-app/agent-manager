import { Banner, ButtonAction, CopyButton, HorizontalStack, Icon, Progress, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { LocateFeed } from './useLocateCall.js';

/** The bar never looks empty while a search runs: it starts at this share of the whole. */
const MIN_PROGRESS_PCT = 4;

/**
 * What the click on a sub-agent did, above the log where the eye is: the search in progress (with a progress bar and Cancel), the call being shown (a
 * persistent banner with Clear), or why the call cannot be shown (a banner with what happened and what can be done). Nothing here is a toast that disappears.
 */
export function LocateBanner({ feed }: { feed: LocateFeed }) {
  const { state } = feed;
  switch (state.phase) {
    case 'idle':
    case 'verifying':
      return null;
    case 'searching':
      return (
        <VerticalStack padding="sm">
          <Banner variant="info" action={<ButtonAction variant="secondary" size="sm" label="Cancel" onClick={feed.cancel} />}>
            <VerticalStack gap="gap-1.5">
              <HorizontalStack gap="gap-2" align="items-center">
                <Icon name="loader-circle" tone="info" spin />
                <Text
                  text={`Looking for the call that started "${state.label}"...${state.page > 0 ? ` (${state.page} ${state.page === 1 ? 'page' : 'pages'} of older entries loaded)` : ''}`}
                  truncate
                />
              </HorizontalStack>
              <Progress label="Search for the call" size="sm" max={100} value={Math.max(MIN_PROGRESS_PCT, Math.round(state.progress * 100))} />
            </VerticalStack>
          </Banner>
        </VerticalStack>
      );
    case 'found':
      return (
        <VerticalStack padding="sm">
          <Banner variant="info" action={<ButtonAction variant="secondary" size="sm" icon="x" label="Clear" onClick={feed.clear} />}>
            <Text text={`Showing the call that started "${state.label}"`} truncate />
          </Banner>
        </VerticalStack>
      );
    case 'missing':
      return (
        <VerticalStack padding="sm">
          <Banner
            variant="warning"
            action={
              <HorizontalStack gap="gap-1.5" align="items-center">
                {state.canSearchAgain ? <ButtonAction variant="secondary" size="sm" label="Search older entries" onClick={feed.retry} /> : null}
                {state.toolUseId !== undefined ? <CopyButton iconOnly text={state.toolUseId} label="Copy the call id (to look it up in the transcript)" /> : null}
                <ButtonAction variant="secondary" size="sm" label="Dismiss" onClick={feed.clear} />
              </HorizontalStack>
            }
          >
            <Text text="Call not shown. " weight="medium" />
            <Text text={state.message} />
          </Banner>
        </VerticalStack>
      );
    case 'error':
      return (
        <VerticalStack padding="sm">
          <Banner
            variant="danger"
            action={
              <HorizontalStack gap="gap-1.5" align="items-center">
                <ButtonAction variant="secondary" size="sm" label="Try again" onClick={feed.retry} />
                <ButtonAction variant="secondary" size="sm" label="Dismiss" onClick={feed.clear} />
              </HorizontalStack>
            }
          >
            <Text text="The search for the call failed. " weight="medium" />
            <Text text={`${state.message} ${state.hint}`} />
          </Banner>
        </VerticalStack>
      );
  }
}

/** The words a screen reader gets while a search runs and when the call is shown (a polite live region). The banners of a failure announce themselves (role status / alert). */
export function locateAnnouncement(feed: LocateFeed): string {
  const { state } = feed;
  switch (state.phase) {
    case 'searching':
      return `Looking for the call that started ${state.label}`;
    case 'found':
      return `Showing the call that started ${state.label}`;
    case 'idle':
    case 'verifying':
    case 'missing':
    case 'error':
      return '';
  }
}
