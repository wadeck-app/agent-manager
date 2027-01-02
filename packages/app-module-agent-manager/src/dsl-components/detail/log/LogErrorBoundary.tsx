import { Banner, ButtonAction, HorizontalStack, VerticalStack } from '@wadeck-app/dsl-ui';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { SUBAGENT_PREFS_KEY } from './subagents/subagentPrefs.js';

interface Props {
  children: ReactNode;
  /** Reloads the page (injected so a test can watch it). */
  onReload?: () => void;
}

interface State {
  /** What was thrown, in words (undefined: nothing failed). */
  reason: string | undefined;
  /** Set when the saved panel settings could not be forgotten (the storage refused): said, never silent. */
  resetProblem: string;
}

const RESET_PROBLEM = 'The panel settings could not be reset (the browser storage refused). Clear the site data of this page for the key "agent-manager.subagents.v1", then reload.';

/**
 * Catches a failure while drawing the log of the selected session (and its right panel), so the rest of the page (the list, the header) stays usable and the user is told
 * what happened and what to do: the host's own message is only the React error. The panel choices are saved by the browser and applied again at every load, so a failure
 * that depends on them would come back at each reload: "Reset the panel settings" forgets them and reloads.
 */
export class LogErrorBoundary extends Component<Props, State> {
  override state: State = { reason: undefined, resetProblem: '' };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { reason: String(error).replace(/^Error: /, '') };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[agent-manager] the log could not be drawn', error, info.componentStack);
  }

  private readonly reset = (): void => {
    try {
      window.localStorage.removeItem(SUBAGENT_PREFS_KEY);
    } catch (error) {
      console.error('[agent-manager] the panel settings could not be reset', error);
      this.setState({ resetProblem: RESET_PROBLEM });
      return;
    }
    (this.props.onReload ?? ((): void => window.location.reload()))();
  };

  private readonly retry = (): void => this.setState({ reason: undefined, resetProblem: '' });

  override render(): ReactNode {
    const { reason, resetProblem } = this.state;
    if (reason === undefined) {
      return this.props.children;
    }
    return (
      <VerticalStack padding="md" gap="gap-2">
        <Banner variant="danger" announce="alert">
          The log of this session could not be drawn: {reason}. Try again; if it fails again, reset the panel settings (the right panel is reopened at each load as you left it) and reload.
          {resetProblem === '' ? '' : ` ${resetProblem}`}
        </Banner>
        <HorizontalStack gap="gap-2">
          <ButtonAction variant="secondary" size="sm" label="Try again" onClick={this.retry} />
          <ButtonAction variant="secondary" size="sm" label="Reset the panel settings and reload" onClick={this.reset} />
        </HorizontalStack>
      </VerticalStack>
    );
  }
}
