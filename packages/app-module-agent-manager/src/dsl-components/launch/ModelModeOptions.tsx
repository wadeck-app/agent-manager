import { Collapsible, FieldSelect, Tooltip } from '@wadeck-app/dsl-ui';
import { useModels } from '../data/useModels.js';
import { PERMISSION_MODE_OPTIONS, isRiskyMode, type ChoiceOption } from '../logic/launchForm.js';
import { joinHint, modelNote, modelOptionsFor } from '../logic/modelChoices.js';
import { YoloWarning } from './YoloWarning.js';
import { modelModeSummary } from '../logic/modelMode.js';
import { TIP_FILL } from '../ui/tipWrap.js';

export interface ModelModeOptionsProps {
  model: string;
  mode: string;
  onModel: (value: string) => void;
  onMode: (value: string) => void;
  /** The session record gave its model or mode: the new session follows them until the user changes one. */
  known: boolean;
  /** The user changed the model or the mode here. */
  changed: boolean;
  /** The fields wait (a request runs). */
  busy: boolean;
  /** The long explanation (where the values come from, the model family of the row): the tooltip of the disclosure, never text in the dialog. */
  hint: string;
}

/** The options of a select, plus the current value when the list does not know it (an exact model id an owned session was launched with). */
function withValue(options: readonly ChoiceOption[], value: string): ChoiceOption[] {
  return value === '' || options.some((option) => option.value === value) ? [...options] : [...options, { value, label: value }];
}

/** The Model and Permission mode of the Fork and Thread dialogs, folded behind one line that says what they are now (the hint is its tooltip). */
export function ModelModeOptions({ model, mode, onModel, onMode, known, changed, busy, hint }: ModelModeOptionsProps) {
  // The older versions valid for the provider of the daemon, or the reason there are none (said in the tooltip).
  const models = useModels();
  return (
    <Tooltip className={TIP_FILL} content={joinHint(hint, modelNote(models))}>
    <span data-model-mode-options="" data-tip-fill="" className="-mx-3 block">
      <Collapsible title={modelModeSummary({ known, changed })}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FieldSelect label="Model" value={model} onChange={onModel} options={withValue(modelOptionsFor(models), model)} disabled={busy} />
          <FieldSelect label="Permission mode" value={mode} onChange={onMode} options={withValue(PERMISSION_MODE_OPTIONS, mode)} disabled={busy} />
        </div>
        {isRiskyMode(mode) ? <YoloWarning /> : null}
      </Collapsible>
    </span>
    </Tooltip>
  );
}
