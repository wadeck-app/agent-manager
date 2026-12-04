import { Tooltip } from '@wadeck-app/dsl-ui';
import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { CategoryList } from './CategoryList.js';
import { PAGE_ROWS, ShowMoreToggle } from './ShowMoreToggle.js';
import { folderName } from '../logic/folderPicker.js';
import { remainingText } from '../logic/guardrails.js';
import type { SessionBlocksDto } from '../shared.js';
import { Empty } from './Empty.js';
import { TD, TH } from './parts.js';
import { Section } from './Section.js';
import { ScrollTable } from '../ui/ScrollTable.js';
import { SessionCell } from './SessionCell.js';

/** The counters of the plugin per session: blocked N times on [category], refused requests and a timeout. A "copy command" gives the text to run in that session. */
export function BlockedSessionsSection({ sessions, now }: { sessions: readonly SessionBlocksDto[]; now: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? sessions : sessions.slice(0, PAGE_ROWS);
  return (
    <Section id="guardrails-blocked" icon={ShieldAlert} title="Blocked sessions" count={sessions.length}>
      {sessions.length === 0 ? (
        <Empty title="No session has been blocked" hint="Counters come from the plugin state of each scanned project. They count only the denials that carry a bypass hint; the timeline below counts every denial." />
      ) : (
        <ScrollTable label="Blocked sessions">
          <thead>
            <tr className="border-b border-border">
              <th className={TH}>Session</th>
              <th className={TH}>Project</th>
              <th className={TH}>Blocked in total</th>
              <th className={TH}>Bypass requests</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((item) => (
              <tr key={`${item.project}|${item.sessionId}`} className="border-b border-border last:border-b-0">
                <td className={TD}>
                  <SessionCell sessionId={item.sessionId} name={item.sessionName} />
                </td>
                <td className={TD}>
                  <Tooltip content={item.project}>
                    <span>{folderName(item.project)}</span>
                  </Tooltip>
                </td>
                <td className={TD}>
                  {item.total === 0 ? (
                    <span className="text-muted">none</span>
                  ) : (
                    <CategoryList blocks={item.blocks} />
                  )}
                </td>
                <td className={TD}>
                  {item.timeoutUntil !== null ? (
                    <span className="text-warning-text">Timed out for {remainingText(item.timeoutUntil - now)} after {item.refusedCount} refused requests</span>
                  ) : item.refusedCount > 0 ? (
                    <span>{item.refusedCount} refused (3 start a 30 min timeout)</span>
                  ) : (
                    <span className="text-muted">none refused</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      )}
      {sessions.length > PAGE_ROWS ? (
        <div className="border-t border-border px-3 py-2">
          <ShowMoreToggle hidden={sessions.length - PAGE_ROWS} open={all} onToggle={() => setAll(!all)} noun="sessions" />
        </div>
      ) : null}
    </Section>
  );
}
