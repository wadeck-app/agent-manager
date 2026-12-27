import { Banner, ButtonAction, HorizontalStack, IconButton, Section, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { useFeedActions, useGuardrailsFeed } from './GuardrailsFeedContext.js';
import { failureText, grantProblemLines, grantWarnings, MODE_CHOICES, PAGE_BASE, PageLink, runAction, useNow, type AgentRow, type CliGrantDto, type GrantRevokedDto, type GrantsAddedDto } from '../deps.js';
import { BlockedSection } from './rules/BlockedSection.js';
import { CliGrantList } from './grants/CliGrantList.js';
import { AddBypassDialog } from './rules/AddBypassDialog.js';
import { GrantList } from './grants/GrantList.js';
import { RulesSection } from './rules/RulesSection.js';
import type { SessionGrantsFeed } from './grants/useSessionGrants.js';
import { useSessionRules } from './rules/useSessionRules.js';

/**
 * The Permissions tab of the right rail: the bypasses of this session as the plugin's own admin CLI lists them (GET /guardrails/sessions/:id/grants), each with a
 * Revoke button (confirmation, then the PIN-gated POST); the bypasses of the other sessions of its project (read from the plugin files, GET /guardrails/overview,
 * read-only); the categories that blocked the session with a button that copies the command to run in the session; Add bypass (a dialog, PIN-gated route, T-23);
 * the rules of the plugin for its folder, collapsed. Without the admin CLI the bypasses of this session are read from the files, Add and Revoke are off, and the
 * panel says so. Every absence is said in words.
 */
export function PermissionsPanel({ session, feed }: { session: AgentRow; feed: SessionGrantsFeed }) {
  const now = useNow(15_000);
  const { overview, view, error, loading, reload, cli } = feed;
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const rules = useSessionRules(session.sessionId);
  const { refresh: refreshSource } = useGuardrailsFeed();
  const actions = useFeedActions();
  const [outcome, setOutcome] = useState({ done: '', warning: '', failed: '' });
  // The PIN dialog comes from the shell fetcher (the route is a sensitive route, sent by the page's `$actions.revokeBypass`); the answer says what was removed, or why nothing was.
  const refresh = (): void => {
    reload();
    refreshSource('rules');
  };
  const added = (result: GrantsAddedDto): void => {
    setAdding(false);
    const length = result.mode === 'once' ? 'for one use' : `for ${MODE_CHOICES.find((choice) => choice.value === result.mode)?.label ?? result.mode}`;
    const granted = result.results.filter((item) => item.status === 'granted');
    const names = granted.map((item) => item.category).join(', ');
    const problems = grantProblemLines(result.results);
    setOutcome({
      done: granted.length === 1 ? `Added a ${names} bypass ${length} (${granted[0]?.id ?? ''}). It is listed below.` : `Added ${granted.length} bypasses (${names}) ${length} (${granted.map((item) => item.id).join(', ')}). They are listed below.`,
      warning: grantWarnings(result.results).join(' '),
      failed: problems.length === 0 ? '' : `Not granted: ${problems.join(' ')}`,
    });
    refresh();
  };
  // True when the PIN-gated request went through (a group of bypasses stops at the first one that did not).
  const revoke = async (grant: CliGrantDto): Promise<boolean> => {
    setBusy(true);
    setOutcome({ done: '', warning: '', failed: '' });
    const result = await runAction<GrantRevokedDto>(() => actions.revokeBypass({ id: grant.id, sessionId: session.sessionId }));
    setBusy(false);
    if (!result.ok || !result.value.ok) {
      setOutcome({ done: '', warning: '', failed: `The ${grant.category} bypass ${grant.id} was not revoked. ${result.ok ? failureText(result.value, 200) : result.text}` });
      reload();
      return false;
    }
    setOutcome({ done: `Revoked the ${grant.category} bypass (${grant.id}). The guardrail applies again to this session.`, warning: result.value.auditError, failed: '' });
    reload();
    return true;
  };
  return (
    <VerticalStack data-permissions-panel="" gap="gap-3" padding="md">
      <HorizontalStack justify="justify-between" align="items-center" gap="gap-2">
        <PageLink to={`${PAGE_BASE}/guardrails`} label="Guardrails page" />
        <IconButton size="icon-xs" aria-label="Refresh the permissions" disabled={loading} loading={loading} onClick={refresh} icon="refresh-cw" />
      </HorizontalStack>
      {error !== '' ? (
        <Banner variant="warning" announce="alert">
          {overview === undefined ? `The bypasses could not be read: ${error}` : `The bypasses could not be refreshed, the list is the last one read: ${error}`}
        </Banner>
      ) : null}
      {overview === undefined && error === '' ? <Text text="Reading the guardrails files..." size="xs" tone="muted" /> : null}
      {overview?.killSwitch.active === true ? <Banner variant="warning">The guardrails emergency switch is on: no protection is active, bypass or not.</Banner> : null}
      {overview !== undefined && overview.problems.length > 0 ? (
        <Banner variant="warning">{`${overview.problems.length} guardrails file${overview.problems.length === 1 ? '' : 's'} could not be read, so the list may be incomplete. The Guardrails page names them.`}</Banner>
      ) : null}
      {outcome.done === '' ? null : <Banner variant="info">{outcome.done}</Banner>}
      {outcome.warning === '' ? null : (
        <Banner variant="warning" announce="alert">
          {outcome.warning}
        </Banner>
      )}
      {outcome.failed === '' ? null : (
        <Banner variant="warning" announce="alert">
          {outcome.failed}
        </Banner>
      )}
      {cli.kind === 'loading' ? <Text text="Reading the bypasses of this session from the plugin..." size="xs" tone="muted" /> : null}
      {cli.kind === 'ok' ? <CliGrantList grants={cli.data.grants} cwdNote={cli.data.cwdNote} busy={busy} onRevoke={revoke} /> : null}
      {cli.kind === 'error' ? (
        <VerticalStack as="section" ariaLabel="This session" gap="gap-1">
          <Banner variant="warning" announce="alert">
            {`The bypasses of this session could not be read from the plugin: ${cli.text}`}
          </Banner>
          {cli.cwdNote === '' ? null : <Text text={cli.cwdNote} size="xs" tone="muted" wrap="words" />}
        </VerticalStack>
      ) : null}
      {cli.kind === 'missing' ? (
        <Banner variant="warning">
          <Text text="read from files (admin CLI not found)" weight="medium" />
          <Text text={` ${cli.text} Revoke needs the w-guardrails admin CLI (plugin 1.29.0 or later): install or update the plugin, then refresh.`} />
        </Banner>
      ) : null}
      {view !== undefined ? (
        <>
          {cli.kind === 'missing' ? <GrantList title="This session" grants={view.mine} empty="No active bypass for this session." now={now} showSession={false} /> : null}
          <GrantList
            title="Other sessions of this project"
            grants={view.project}
            empty={session.cwd === '' ? 'The folder of this session is unknown, so its project cannot be matched.' : 'No active bypass for the other sessions of this project.'}
            now={now}
            showSession
          />
        </>
      ) : null}
      <BlockedSection session={session} view={view} />
      <Section level={3} title="Request a bypass" icon="shield-plus">
        <VerticalStack gap="gap-2" align="items-start">
          <Text text="Add a bypass for this session here (your PIN is asked), or copy a command above and run it in the session: you then answer the plugin dialog there." size="xs" tone="muted" />
          <ButtonAction variant="secondary" size="sm" disabled={cli.kind !== 'ok'} icon="shield-plus" label="Add bypass" onClick={() => setAdding(true)} />
          {cli.kind === 'missing' ? <Text text="Add bypass needs the w-guardrails admin CLI (plugin 1.29.0 or later): install or update the plugin, then refresh." size="xs" tone="muted" /> : null}
          {cli.kind === 'error' ? <Text text="Add bypass is off while the plugin answers with an error (see the alert above): fix it, then refresh." size="xs" tone="muted" /> : null}
        </VerticalStack>
      </Section>
      <RulesSection rules={rules} />
      {adding && cli.kind === 'ok' ? <AddBypassDialog session={session} folder={cli.data.cwd === '' ? session.cwd : cli.data.cwd} rules={rules} onClose={() => setAdding(false)} onAdded={added} /> : null}
    </VerticalStack>
  );
}
