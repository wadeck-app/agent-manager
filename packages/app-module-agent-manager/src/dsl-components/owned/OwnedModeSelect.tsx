import { CompactSelect } from '@wadeck-app/dsl-ui';
import { PERMISSION_MODE_OPTIONS, isRiskyMode } from '../logic/launchForm.js';

// The red marker of a live session in YOLO: border, fill and text all danger tokens.
const YOLO_MARK = 'shrink-0 rounded border border-danger bg-danger-bg px-1.5 text-xs font-semibold text-danger-text';
// The label is a flex row that may shrink below its content (min-w-0), and so is the span of the select: without it the select keeps its full width and leaves the row.
const MODE_LABEL = 'flex min-w-0 max-w-full items-center gap-1.5 text-sm text-muted [&>span]:min-w-0 [&>span]:shrink';

interface OwnedModeSelectProps {
  /** The permission mode the daemon reports ('' while unknown). */
  mode: string;
  disabled: boolean;
  /** YOLO is never one click: the page confirms what it lifts before anything is sent. */
  onRisky: () => void;
  onPick: (mode: string) => void;
}

/** The permission mode of a live Web session: a compact select, with the red YOLO marker while the mode lifts the guardrails. */
export function OwnedModeSelect({ mode, disabled, onRisky, onPick }: OwnedModeSelectProps) {
  const modeOptions = PERMISSION_MODE_OPTIONS.filter((option) => option.value !== '');
  const unknownMode = mode !== '' && !modeOptions.some((option) => option.value === mode);
  return (
    <label className={MODE_LABEL}>
      Mode
      <CompactSelect
        ariaLabel="Permission mode"
        size="sm"
        value={mode}
        disabled={disabled}
        onChange={(next) => (isRiskyMode(next) ? onRisky() : onPick(next))}
        options={[
          ...(mode === '' ? [{ value: '', label: '(not reported)' }] : []),
          ...(unknownMode ? [{ value: mode, label: mode }] : []),
          ...modeOptions.map((option) => ({ value: option.value, label: option.label })),
        ]}
      />
      {isRiskyMode(mode) ? (
        <span data-yolo-active="" className={YOLO_MARK}>
          YOLO
        </span>
      ) : null}
    </label>
  );
}
