import { Hourglass } from 'lucide-react';
import { Tooltip, type BackgroundTaskDto } from '../deps.js';

const ROW = 'flex min-w-0 flex-col gap-0.5 px-3 py-1 text-xs';

/** What the tooltip of every row says: the transcript is the only source, and it holds no state. */
export const NOT_SEEN_FINISHED_TIP = 'Not seen finished: no completion notice was found in the transcript; the task may still run or its notice was not written.';

const pad = (value: number): string => String(value).padStart(2, '0');

/** "started 14:05" in the local time zone. */
export function startedText(at: number): string {
  const date = new Date(at);
  return `started ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function BackgroundTaskRow({ task }: { task: BackgroundTaskDto }) {
  return (
    <li data-background-task={task.id}>
      <Tooltip content={`${task.summary}. ${NOT_SEEN_FINISHED_TIP}`} side="left" describe={false}>
        <div className={ROW}>
          <span className="flex min-w-0 items-center gap-2">
            <Hourglass aria-hidden="true" className="h-am-icon-sm w-am-icon-sm shrink-0 text-muted" />
            <span className="min-w-0 flex-1 truncate font-medium text-content">{task.name}</span>
            {task.startedAt === undefined ? null : <span className="shrink-0 tabular-nums text-muted">{startedText(task.startedAt)}</span>}
          </span>
          <span className="break-all font-mono text-muted">{task.summary}</span>
        </div>
      </Tooltip>
    </li>
  );
}
