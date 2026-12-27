import { Banner, DataTable, FieldSelect, FieldText, HorizontalStack, RefreshButton, Section, Spinner, Text, ToggleButton, VerticalStack } from '@wadeck-app/dsl-ui';
import { useCallback, useMemo, useState } from 'react';
import { denialColumns, type DenialTableRow } from '../denialColumns.js';
import { Empty } from '../Empty.js';
import { PAGE_ROWS, ShowMoreToggle } from '../ShowMoreToggle.js';
import { plural } from '@/dsl-components/shared.js';
import { useDenials, type DenialFilter, type DenialReads } from '../useGuardrails.js';

const LIMITS = [50, 100, 250, 500];
const SESSION_OK = /^[0-9a-f]{0,8}$/i;

/**
 * The newest denials and asks of the plugin's journal (all projects), with filters. The tail of the journal only, newest first, in a bounded read. Command
 * texts come from a PIN-protected route and are asked for on purpose ("Show commands"): they are not masked.
 */
export function DenialsSection({ reads }: { reads: Partial<DenialReads> }) {
  const [filter, setFilter] = useState<DenialFilter>({ day: '', category: '', session: '', limit: 100 });
  const [wantCommands, setWantCommands] = useState(false);
  const [allRows, setAllRows] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const loaded = useDenials(filter, wantCommands, reads);
  const value = loaded.value;
  // A chosen day stays in the list even when a refresh does not return it.
  const dayChoices = [...new Set([...(value?.days ?? []), ...(filter.day === '' ? [] : [filter.day])])].sort().reverse();
  const categoryChoices = [...new Set([...(value?.categories ?? []), ...(filter.category === '' ? [] : [filter.category])])].sort();
  // A new filter is a new list: the rows folded back to the first page (QA5 F11), not the expanded state of the previous list.
  const set = (patch: Partial<DenialFilter>): void => {
    setAllRows(false);
    setExpanded(new Set());
    setFilter((previous) => ({ ...previous, ...patch }));
  };
  const toggleFull = useCallback((key: string): void => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) {
        next.add(key);
      }
      return next;
    });
  }, []);
  const withCommands = value?.withCommands === true;
  const columns = useMemo(() => denialColumns({ withCommands, expanded, onToggle: toggleFull }), [withCommands, expanded, toggleFull]);
  const rows: DenialTableRow[] = (value?.denials ?? []).map((denial, index) => ({ key: `${denial.at}|${denial.session}|${index}`, denial }));
  const shownRows = allRows ? rows : rows.slice(0, PAGE_ROWS);
  // Said once for the table, not on every row (rule 9): the rows with a command that was not asked for.
  const hiddenCommands = withCommands ? 0 : rows.filter((item) => item.denial.hasCommand && item.denial.file === '').length;
  return (
    <Section
      id="guardrails-denials"
      icon="clock"
      title="Recent denials"
      count={value?.denials.length}
      actions={
        <>
          <ToggleButton size="sm" label="Show commands (PIN)" checked={wantCommands && loaded.commandsError === ''} onChange={() => setWantCommands((previous) => !previous)} />
          <RefreshButton label="Refresh the timeline" onClick={loaded.reload} loading={loaded.loading} />
        </>
      }
    >
      <VerticalStack gap="gap-3">
        <HorizontalStack wrap gap="gap-3" align="items-end">
          <FieldSelect size="sm" label="Day" value={filter.day} onChange={(day) => set({ day })} options={[{ value: '', label: 'Newest days' }, ...dayChoices.map((day) => ({ value: day, label: day }))]} />
          <FieldSelect size="sm" label="Category" value={filter.category} onChange={(category) => set({ category })} options={[{ value: '', label: 'All categories' }, ...categoryChoices.map((category) => ({ value: category, label: category }))]} />
          <FieldText
            size="sm"
            label="Session prefix"
            description="First characters of its id"
            value={filter.session}
            placeholder="287760ca"
            maxLength={8}
            spellCheck={false}
            autoComplete="off"
            onChange={(session) => SESSION_OK.test(session) && set({ session: session.toLowerCase() })}
          />
          <FieldSelect size="sm" label="Show" value={String(filter.limit)} onChange={(limit) => set({ limit: Number(limit) })} options={LIMITS.map((limit) => ({ value: String(limit), label: `${limit} newest` }))} />
        </HorizontalStack>
        {loaded.error !== '' ? <Banner variant="danger">{loaded.error}</Banner> : null}
        {loaded.commandsError !== '' ? <Banner variant="warning">The command texts are not shown: {loaded.commandsError}</Banner> : null}
        {value?.problems.map((item) => (
          <Banner key={`${item.file}|${item.message}`} variant="warning">
            {item.file} {item.message}. {item.hint}
          </Banner>
        ))}
        {value !== undefined && value.withCommands ? <Banner variant="warning">{value.note}</Banner> : null}
        {hiddenCommands > 0 ? <Text text={`${hiddenCommands === 1 ? 'The command of 1 denial is hidden' : `The commands of ${plural(hiddenCommands, 'denial')} are hidden`}: turn on Show commands (PIN) to read ${hiddenCommands === 1 ? 'it' : 'them'}.`} size="sm" tone="muted" /> : null}
        {value === undefined && loaded.error === '' ? <Spinner size="sm" label="Loading the journal tail..." /> : null}
        {value !== undefined && value.denials.length === 0 ? <Empty title="No denial matches" hint={value.truncated ? 'Older records were not searched (read limit); pick a day to look further back.' : 'The filters match nothing in the journal.'} /> : null}
        {value !== undefined && value.denials.length > 0 ? <DataTable rows={shownRows} columns={columns} rowKey="key" minWidth={60} /> : null}
        {value !== undefined && value.denials.length > PAGE_ROWS ? (
          <HorizontalStack>
            <ShowMoreToggle hidden={value.denials.length - PAGE_ROWS} open={allRows} onToggle={() => setAllRows(!allRows)} noun="denials" />
          </HorizontalStack>
        ) : null}
        {value !== undefined ? (
          <Text text={`Read ${Math.round(value.bytesRead / 1024)} KB from the end of the journal, newest first.${value.truncated ? ' Older records exist that were not read: narrow the filter or pick a day.' : ' Nothing older matches.'}`} size="xs" tone="muted" />
        ) : null}
      </VerticalStack>
    </Section>
  );
}
