import { Banner, FieldSelect, FieldText } from '@wadeck-app/dsl-ui';
import { CODEX_SANDBOX_OPTIONS, PERMISSION_MODE_OPTIONS, TOOL_CHOICES, TOOL_GUARDRAILS_NOTE, choiceHint, isRiskyMode, type ChoiceOption, type LaunchPrefs, type LaunchToolId } from '../logic/launchForm.js';
import { joinHint, modelNote } from '../logic/modelChoices.js';
import type { useModels } from '../data/useModels.js';
import { YoloWarning } from './YoloWarning.js';
import { ResponsiveGrid } from '../../dsl-forks/ResponsiveGrid.js';
import { ToolFieldTooltipWrapper } from '../../dsl-forks/ToolFieldTooltipWrapper.js';

interface ToolFieldsProps {
  prefs: LaunchPrefs;
  tool: LaunchToolId;
  models: ReturnType<typeof useModels>;
  modelOptions: readonly ChoiceOption[];
  disabled: boolean;
  onChange: (next: Partial<LaunchPrefs>) => void;
  onTool: (next: LaunchToolId) => void;
}

/** The tool (a terminal session only), the notice of a tool other than Claude Code, then its model and permission mode (or sandbox) fields. */
export function ToolFields({ prefs, tool, models, modelOptions, disabled, onChange, onTool }: ToolFieldsProps) {
  const toolName = TOOL_CHOICES.find((choice) => choice.id === tool)?.label ?? 'Claude Code';
  return (
    <>
      {prefs.hostKind === 'hc' ? (
        <ToolFieldTooltipWrapper content={TOOL_CHOICES.find((choice) => choice.id === tool)?.description ?? ''} dataAttr="data-launch-tool">
          <FieldSelect label="Tool" value={tool} onChange={(next) => onTool(next as LaunchToolId)} options={TOOL_CHOICES.map((choice) => ({ value: choice.id, label: choice.label }))} disabled={disabled} />
        </ToolFieldTooltipWrapper>
      ) : null}
      {tool !== 'claude' ? (
        <Banner variant="warning">
          {toolName}: {TOOL_GUARDRAILS_NOTE} It writes its session only when you send its first message, so the row says "waiting for the first message" until then.
        </Banner>
      ) : null}

      <ResponsiveGrid>
        {tool !== 'claude' ? (
          <FieldText label="Model (optional)" value={prefs.model} onChange={(next) => onChange({ model: next })} disabled={disabled} autoComplete="off" description={tool === 'opencode' ? 'provider/model, e.g. anthropic/claude-sonnet-5-5 (opencode models lists them). Empty: OpenCode decides.' : 'A Codex model name, e.g. gpt-5.1. Empty: Codex decides.'} />
        ) : null}
        {tool === 'codex' ? <FieldSelect label="Sandbox" value={prefs.permissionMode} onChange={(next) => onChange({ permissionMode: next })} options={[...CODEX_SANDBOX_OPTIONS]} disabled={disabled} /> : null}
        {tool === 'claude' ? (
          <>
            {/* The hint of the selected model (alias or exact version) is the tooltip of the field, not text under it. */}
            <ToolFieldTooltipWrapper content={joinHint(choiceHint(modelOptions, prefs.model), modelNote(models))}>
              <FieldSelect label="Model" value={prefs.model} onChange={(next) => onChange({ model: next })} options={[...modelOptions]} disabled={disabled} />
            </ToolFieldTooltipWrapper>
            {/* The explanation of the mode is the tooltip of the field, not a hint line above the select (it pushed the select down, out of line with Model). */}
            <ToolFieldTooltipWrapper content={prefs.hostKind === 'hc' ? 'Applied when Claude Code starts in the terminal.' : prefs.hostKind === 'bg' ? 'Applied at start; a background session cannot change it remotely.' : 'You can change it later from the session header.'}>
              <FieldSelect label="Permission mode" value={prefs.permissionMode} onChange={(next) => onChange({ permissionMode: next })} options={[...PERMISSION_MODE_OPTIONS]} disabled={disabled} />
            </ToolFieldTooltipWrapper>
          </>
        ) : null}
      </ResponsiveGrid>

      {tool === 'claude' && isRiskyMode(prefs.permissionMode) ? <YoloWarning /> : null}
    </>
  );
}
