import { ConfirmDialog, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { YOLO_WARNING } from '#dsl-components/logic/forms/launchForm.js';
import { TOOL_LABEL } from '#dsl-components/logic/owned.js';
import type { AgentRow } from '#dsl-components/data/types.js';
import { RESUME_TEXT } from './ownedTexts.js';
import type { OwnedPending } from '../session/useOwnedRequests.js';

interface OwnedBarDialogsProps {
  pending: OwnedPending | undefined;
  /** A background session: its own words for Stop and Forget. */
  bg: boolean;
  tool: AgentRow['tool'];
  leftover: number | undefined;
  busy: boolean;
  error: string;
  onOpenChange: (open: boolean) => void;
  onStop: () => void;
  onResume: () => void;
  onYolo: () => void;
  onForget: () => void;
}

/** The paragraphs of a confirmation, one under the other. */
function paragraphs(...texts: readonly string[]) {
  return (
    <VerticalStack gap="gap-2">
      {texts.map((text) => (
        <Text key={text} text={text} />
      ))}
    </VerticalStack>
  );
}

const STOP_BG = ['The session ends: agent-manager runs claude stop for it, so the supervisor stops its process and a turn that is running stops with it.', 'The conversation is kept. The session stays in the list as exited, and Resume restarts it with claude respawn.'];
const STOP_WEB = ['The session ends: its claude process is stopped, and a turn that is running stops with it.', 'The conversation stays on disk. The session stays in the list as exited, and you can resume it from here.'];
const FORGET_BG = 'The session leaves the list, and agent-manager runs claude rm for it: it is also removed from the Claude Code supervisor (and from claude agents), with the worktree Claude Code made for it when that is safe to delete. It can no longer be resumed from here.';
const FORGET_WEB = 'The session leaves the list and the daemon forgets it, so it can no longer be resumed from here.';

/** The confirmation of Stop, Resume anyway, YOLO and Forget: each says what the action does and what it leaves behind. */
export function OwnedBarDialogs({ pending, bg, tool, leftover, busy, error, onOpenChange, onStop, onResume, onYolo, onForget }: OwnedBarDialogsProps) {
  const shared = { open: true, confirmVariant: 'danger', busy, error, onOpenChange } as const;
  if (pending === 'stop') {
    return <ConfirmDialog {...shared} title="Stop this session?" confirmLabel="Stop the session" onConfirm={onStop} message={paragraphs(...(bg ? STOP_BG : STOP_WEB))} />;
  }
  if (pending === 'resume') {
    return (
      <ConfirmDialog
        {...shared}
        title="Resume although a claude process may still run?"
        confirmLabel="Resume anyway"
        onConfirm={onResume}
        message={paragraphs(`A claude process of the old daemon (pid ${String(leftover)}) may still be alive for this session. Resuming starts a second one on the same conversation.`, 'Check that the process is gone (Task Manager, or ps) before you go on.', RESUME_TEXT)}
      />
    );
  }
  if (pending === 'yolo') {
    return (
      <ConfirmDialog
        {...shared}
        title="Turn YOLO on for this session?"
        confirmLabel="Turn YOLO on"
        onConfirm={onYolo}
        message={paragraphs(YOLO_WARNING, 'You can leave YOLO from this same list; what ran in the meantime cannot be undone from here.')}
      />
    );
  }
  if (pending === 'forget') {
    const first = tool !== undefined ? `The entry leaves the list. The ${TOOL_LABEL[tool]} terminal keeps running: close it with hc kill if you do not need it. Its session stays in the files of ${TOOL_LABEL[tool]}.` : bg ? FORGET_BG : FORGET_WEB;
    return (
      <ConfirmDialog
        {...shared}
        title={tool === undefined ? 'Forget this session?' : 'Forget this entry?'}
        confirmLabel="Forget it"
        onConfirm={onForget}
        message={paragraphs(first, ...(tool === undefined ? ['The transcript file of Claude Code stays on disk.'] : []))}
      />
    );
  }
  return null;
}
