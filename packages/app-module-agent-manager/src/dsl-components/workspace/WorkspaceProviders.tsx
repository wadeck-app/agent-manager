import type { ReactNode } from 'react';
import { GuardrailsFeedProvider, type BackgroundTasksSourceValue, type GrantsSourceValue, type GuardrailsSourceValue, type ModelsSourceValue, type OwnedSourceValue, type RulesSourceValue, type PageActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { SelectionKeys } from '../batch/bar/SelectionKeys.js';
import { RowLookProvider } from '../lists/row/RowLookContext.js';
import { SelectionProvider } from '../lists/selection.js';
import type { ChatLayoutVariant } from '../logic/log/chatLayoutPref.js';
import type { RowLook } from '#commons/rowLookVars.js';
import { AdoptProvider } from '../owned/handover/AdoptProvider.js';
import { DaemonStateProvider } from '../owned/DaemonState.js';
import { LiveThreadsProvider } from '../owned/bar/LiveThreads.js';
import type { OwnedSessionDto } from '../shared.js';
import { ChatLayoutProvider } from '../ui/ChatLayoutContext.js';
import { StaleModuleNotice } from '../ui/banner/StaleModuleNotice.js';
import { useSelectionUntouched } from './state/useSelectionUntouched.js';

interface WorkspaceProvidersProps {
  /** Every session the page has: a selected id that is not in it any more is dropped. */
  existingIds: ReadonlySet<string>;
  daemonDown: boolean;
  onAdopted: (session: OwnedSessionDto) => void;
  /** The live threads of a source session (the dialog of a thread shows the cap before the daemon refuses). */
  liveThreads: (sessionId: string) => number;
  rowLook: RowLook;
  onRowLook: (look: RowLook) => void;
  chatLayout: ChatLayoutVariant;
  onChatLayout: (layout: ChatLayoutVariant) => void;
  /** The `guardrails`, `grants`, `rules`, `backgroundTasks`, `models` and `owned` page sources and the page refresh: the Permissions tab, the log of the detail, the launch dialogs and the owned header read them. */
  guardrails: GuardrailsSourceValue | undefined;
  grants: GrantsSourceValue | undefined;
  rules: RulesSourceValue | undefined;
  backgroundTasks: BackgroundTasksSourceValue | undefined;
  models: ModelsSourceValue | undefined;
  owned: OwnedSourceValue | undefined;
  onRefresh: ((source?: string) => Promise<void>) | undefined;
  /** The selected session id (lower case), undefined when none: tells the feed whether the selection is still the one the page opened on. */
  selectedId: string | undefined;
  /** The runners of the page's `$actions` (the components read them from the feed). */
  actions: PageActions | undefined;
  children: ReactNode;
}

/** The contexts the page shares with its list, its detail and its dialogs: selection, daemon state, adoption, threads, row look and chat layout. */
export function WorkspaceProviders({ existingIds, daemonDown, onAdopted, liveThreads, rowLook, onRowLook, chatLayout, onChatLayout, guardrails, grants, rules, backgroundTasks, models, owned, onRefresh, selectedId, actions, children }: WorkspaceProvidersProps) {
  const selectionUntouched = useSelectionUntouched(selectedId);
  return (
    <SelectionProvider existing={existingIds}>
      <SelectionKeys />
      <DaemonStateProvider down={daemonDown}>
        {/* Above the adoption dialog: it runs the page actions of the feed (`adoptOwned`), and it is rendered by AdoptProvider, not inside its children. */}
        <GuardrailsFeedProvider guardrails={guardrails} grants={grants} rules={rules} backgroundTasks={backgroundTasks} models={models} owned={owned} onRefresh={onRefresh} selectionUntouched={selectionUntouched} actions={actions}>
          <AdoptProvider onAdopted={onAdopted}>
            <LiveThreadsProvider count={liveThreads}>
              <RowLookProvider look={rowLook} setLook={onRowLook}>
                <ChatLayoutProvider layout={chatLayout} setLayout={onChatLayout}>
                  <StaleModuleNotice />
                  {children}
                </ChatLayoutProvider>
              </RowLookProvider>
            </LiveThreadsProvider>
          </AdoptProvider>
        </GuardrailsFeedProvider>
      </DaemonStateProvider>
    </SelectionProvider>
  );
}
