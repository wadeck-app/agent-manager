import { Banner, ButtonAction, HorizontalStack, ScrollArea, SearchBar, SegmentedControl, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { failureText, runAction } from '#dsl-components/data/http.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { filterOlder, OLDER_DAY_CHOICES, OLDER_DEFAULT_DAYS, olderBlockedText, olderName } from '#dsl-components/logic/list/olderSessions.js';
import type { OlderDays } from '#dsl-components/logic/list/olderSessions.js';
import type { OlderSession, OlderSessionsOk, OlderSessionsResponse } from '#dsl-components/shared.js';
import { OlderNotices } from './OlderNotices.js';
import { OlderRow } from './OlderRow.js';
import { AppDialog } from '#dsl-components/ui/popup/AppDialog.js';
import { useNow } from '#dsl-components/ui/hooks.js';
import { useAdopt } from '../handover/AdoptProvider.js';
import { DAEMON_DOWN_REASON, useDaemonDown } from '../DaemonState.js';

type Look = { kind: 'loading' } | { kind: 'failed'; text: string; code?: string } | { kind: 'found'; list: OlderSessionsOk };

const NO_ADOPT_REASON = 'This page has no dialog to resume a session (the adoption host is missing). Reload the page.';

/** The read of GET /sessions/older for a window, again when `attempt` changes (Retry). The page's `$queries.readOlderSessions`, read through a ref. */
function useOlderLook(days: OlderDays, attempt: number): Look {
  const [look, setLook] = useState<Look>({ kind: 'loading' });
  const feedActions = useFeedActions();
  const actionsRef = useRef(feedActions);
  actionsRef.current = feedActions;
  useEffect(() => {
    let current = true;
    setLook({ kind: 'loading' });
    void (async () => {
      const result = await runAction<OlderSessionsResponse>(() => actionsRef.current.readOlderSessions({ days }));
      if (!current) {
        return;
      }
      if (!result.ok) {
        setLook({ kind: 'failed', text: result.text, ...(result.code === undefined ? {} : { code: result.code }) });
      } else if (!result.value.ok) {
        setLook({ kind: 'failed', text: failureText(result.value, 200) });
      } else {
        setLook({ kind: 'found', list: result.value });
      }
    })();
    return () => {
      current = false;
    };
  }, [days, attempt]);
  return look;
}

/**
 * "Resume a past session" (AGENT-18, D-100 option B): the transcripts of the Claude Code projects folder that are not running and not owned, newest first (GET /sessions/older, read
 * only). The search works on the rows on hand. Resume closes this list and opens the adoption dialog, which asks the daemon (read-only look first) and sends the PIN-gated POST.
 */
export function OlderSessionsDialog({ onClose }: { onClose: () => void }) {
  const [days, setDays] = useState<OlderDays>(OLDER_DEFAULT_DAYS);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const look = useOlderLook(days, attempt);
  const adopt = useAdopt();
  const daemonDown = useDaemonDown() || (look.kind === 'found' && look.list.ownedError?.code === 'daemon-not-running');
  const now = useNow();
  const rows = look.kind === 'found' ? look.list.rows : [];
  const shown = useMemo(() => filterOlder(rows, search), [rows, search]);
  const resume = (row: OlderSession): void => {
    if (adopt === undefined) {
      return;
    }
    onClose();
    adopt.open({ sessionId: row.sessionId, name: olderName(row) });
  };
  const resumeOff = (row: OlderSession): string => (adopt === undefined ? NO_ADOPT_REASON : daemonDown ? DAEMON_DOWN_REASON : olderBlockedText(row));
  return (
    <AppDialog title="Resume a past session" onClose={onClose} size="wide" actions={<ButtonAction variant="secondary" label="Close" onClick={onClose} autoFocus />}>
      <VerticalStack gap="gap-3" data-older-dialog="">
        <HorizontalStack gap="gap-2" align="items-center" wrap>
          <SearchBar size="sm" width="lg" debounceMs={0} value={search} onChange={setSearch} ariaLabel="Search past sessions" placeholder="Search title, first message or project" counter={search.trim() !== '' && look.kind === 'found' ? `${shown.length} of ${rows.length}` : undefined} />
          <SegmentedControl ariaLabel="Days to look back" size="sm" options={OLDER_DAY_CHOICES.map((choice) => ({ value: String(choice), label: `${choice} days` }))} value={String(days)} onChange={(value) => setDays(Number(value) as OlderDays)} />
        </HorizontalStack>
        {look.kind === 'loading' ? <Spinner size="sm" label={`Reading the transcripts of the last ${days} days...`} /> : null}
        {look.kind === 'failed' ? (
          <Banner variant="danger">
            <VerticalStack gap="gap-2" data-older-failed={look.code ?? ''}>
              <Text text={look.text} size="sm" />
              <HorizontalStack>
                <ButtonAction variant="secondary" size="sm" icon="refresh-cw" label="Retry" onClick={() => setAttempt((count) => count + 1)} />
              </HorizontalStack>
            </VerticalStack>
          </Banner>
        ) : null}
        {look.kind === 'found' ? <OlderNotices list={look.list} daemonDown={daemonDown} /> : null}
        {look.kind === 'found' && rows.length === 0 ? <Text text={`No past session in the last ${days} days. Sessions that are running, or that the daemon already owns, are not listed here.${days < 30 ? ' Try a longer window.' : ''}`} size="sm" data={{ 'older-empty': true }} /> : null}
        {look.kind === 'found' && rows.length > 0 && shown.length === 0 ? (
          <VerticalStack gap="gap-2" data-older-no-hit="">
            <Text text={`No past session matches "${search.trim()}" among the ${rows.length} listed.`} size="sm" />
            <HorizontalStack>
              <ButtonAction variant="secondary" size="sm" label="Clear the search" onClick={() => setSearch('')} />
            </HorizontalStack>
          </VerticalStack>
        ) : null}
        {look.kind === 'found' && look.list.truncated ? <Text text={`Showing ${rows.length} of ${look.list.total}: the oldest are not listed, and the search only looks at these ${rows.length}.`} size="xs" tone="muted" data={{ 'older-truncated': true }} /> : null}
        {shown.length > 0 ? (
          <ScrollArea maxHeight="lg" focusable ariaLabel="Past sessions">
            <VerticalStack divided data-older-list="">
              {shown.map((row) => (
                <OlderRow key={row.sessionId} row={row} now={now} resumeOff={resumeOff(row)} onResume={() => resume(row)} />
              ))}
            </VerticalStack>
          </ScrollArea>
        ) : null}
        <Text text="Resume opens the adoption dialog: it checks the session again and asks for your PIN." size="xs" tone="muted" />
      </VerticalStack>
    </AppDialog>
  );
}
