import { Badge, Tooltip } from '@wadeck-app/dsl-ui';
import { PAGE_BASE } from '../data/http.js';
import { MONO } from '../guardrails/parts.js';
import { clockText } from '../logic/guardrails.js';
import type { SessionRowDto } from '../shared.js';
import { STATE_MEANING } from '../logic/states.js';
import { Chip } from '../ui/Chip.js';
import { Scope } from '../ui/Scope.js';
import { ScrollTable } from '../ui/ScrollTable.js';
import { StateChip } from '../ui/StateChip.js';
import { TIP_FIT } from '../ui/tipWrap.js';

// 8 px of side padding (the Guardrails tables use 12): eight columns must fit the 975 px of the page at 1280 px, with Harness and Alive in view (QA5 F1).
const TH = 'whitespace-nowrap px-2 py-2 text-left text-xs font-medium text-muted';
const TD = 'px-2 py-2 align-top text-sm text-content';

export interface SessionsTableProps {
  /** `$sources.sessions.sessions`: the rows of the page source (the page owns the poll). Absent while the first answer is awaited. */
  rows?: SessionRowDto[];
  /** `$sources.sessions.hiddenText`: the sentence that says how many dead sessions the filter hides. Empty or absent: none. */
  hiddenText?: string;
  /** `$sources.sessions.emptyText`: why there is nothing to list (no registry folder, only dead sessions...). Empty or absent: the plain "No session to show". */
  emptyText?: string;
}

/** What the registry says, with what it waits for when it says so: "busy", "waiting: permission prompt". */
function detailOf(row: SessionRowDto): string {
  return row.reason === '' ? row.status : `${row.status}: ${row.reason}`;
}

/**
 * The Table page: one row per session, every registry field in a column. A real table in a scroll region (ui/ScrollTable: a minimum width, a visible cue
 * when columns are out of view), a long name is cut with an ellipsis (its full text is the tooltip), never in the middle of a word on two lines. The state is the chip of the Agents page (same words, same colours); the harness is a
 * neutral chip (its version is information, not a verdict: a colour would make 2.1.322 look wrong).
 *
 * @registryCategory composite
 * @registryTags sessions table
 */
export function SessionsTable({ rows, hiddenText, emptyText }: SessionsTableProps) {
  return (
    <Scope>
      {/* pt-4 = the space-y-4 of PageContent: the host wrapper of a custom component does not get that margin. */}
      <div className="flex min-w-0 flex-col gap-2 pt-4">
        {hiddenText === undefined || hiddenText === '' ? null : <p className="text-sm text-muted">{hiddenText}</p>}
        {rows === undefined ? (
          <div role="status" aria-busy="true" className="rounded-lg border border-border bg-surface p-3 text-sm text-muted">
            Loading the sessions...
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface p-3 text-sm text-muted">{emptyText === undefined || emptyText === '' ? 'No session to show' : emptyText}</div>
        ) : (
          <div className="min-w-0 rounded-lg border border-border bg-surface">
            <ScrollTable label="Agents table">
              <thead>
                <tr className="border-b border-border">
                  <th className={TH}>Session</th>
                  <th className={TH}>Folder</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Detail</th>
                  <th className={TH}>Status since</th>
                  <th className={TH}>PID</th>
                  <th className={TH}>Harness</th>
                  <th className={TH}>Alive</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  return (
                    <tr key={row.sessionId} className="border-b border-border last:border-b-0">
                      <td className={`${TD} max-w-72 whitespace-nowrap font-medium`}>
                        <Tooltip className={TIP_FIT} content={`${row.displayName} (${row.sessionId})`} describe={false}>
                          <a data-tip-fit="" href={`${PAGE_BASE}/agents?session=${encodeURIComponent(row.sessionId)}`} className="block truncate text-primary underline">
                            {row.displayName}
                          </a>
                        </Tooltip>
                      </td>
                      <td className={`${TD} max-w-48 whitespace-nowrap`}>
                        <Tooltip className={TIP_FIT} content={row.cwd} describe={false}>
                          <span data-tip-fit="" className="block truncate">
                            {row.folder}
                          </span>
                        </Tooltip>
                      </td>
                      <td className={`${TD} whitespace-nowrap`}>
                        <Tooltip content={STATE_MEANING[row.state]}>
                          <span className="inline-flex">
                            <StateChip state={row.state} />
                          </span>
                        </Tooltip>
                      </td>
                      <td className={`${TD} max-w-28 text-muted`}>
                        <Tooltip className={TIP_FIT} content={detailOf(row)} describe={false}>
                          <span data-tip-fit="" className="block truncate">
                            {detailOf(row)}
                          </span>
                        </Tooltip>
                      </td>
                      <td className={`${TD} whitespace-nowrap tabular-nums`}>
                        {row.statusUpdatedAt === undefined ? null : (
                          <Tooltip className={TIP_FIT} content={clockText(row.statusUpdatedAt)} describe={false}>
                            <span data-tip-fit="">{clockText(row.statusUpdatedAt).slice(5, 16)}</span>
                          </Tooltip>
                        )}
                      </td>
                      <td className={`${TD} whitespace-nowrap ${MONO}`}>{row.pid}</td>
                      <td className={`${TD} whitespace-nowrap`}>
                        <Chip data-harness-chip="" variant="neutral">
                          {row.harness}
                        </Chip>
                      </td>
                      <td className={`${TD} whitespace-nowrap`}>
                        <Badge label={row.alive ? 'alive' : 'dead'} variant={row.alive ? 'success' : 'danger'} tone="subtle" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </ScrollTable>
          </div>
        )}
      </div>
    </Scope>
  );
}
