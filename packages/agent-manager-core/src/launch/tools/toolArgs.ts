import { LaunchError } from '../errors.js';

/*
 * The tools the New session dialog can launch (#189, D58, threat model T-29): an ENUM, never a program path. OpenCode and Codex are started in a
 * herdr-core terminal only (research/other-harness-launch.md). The program name and every flag come from the allow-lists below, built in code; no
 * request field carries a flag. The flags that lift a protection are not in any list, so they cannot be built and are refused when found in an array:
 * OpenCode `--auto`, Codex `--dangerously-bypass-approvals-and-sandbox`, `--yolo`, `-s danger-full-access`, `-a never`.
 */

export const LAUNCH_TOOLS = ['claude', 'opencode', 'codex'] as const;
export type LaunchTool = (typeof LAUNCH_TOOLS)[number];
/** The tools started by the allow-list builder of this file (Claude Code has its own builders). */
export type OtherTool = Exclude<LaunchTool, 'claude'>;

/** What the dialog may choose for another tool. Every field is optional; an unknown key is refused. */
export interface ToolLaunchOptions {
  model?: string;
  permissionMode?: string;
  /** The first message: both tools write their session files only when a first message exists (measured, research/other-harness-launch.md section 6). */
  prompt?: string;
}

export interface ToolCommand {
  program: OtherTool;
  args: string[];
}

const MAX_PROMPT_CHARS = 4096;
const OPTION_KEYS: readonly string[] = ['model', 'permissionMode', 'prompt'];

/** OpenCode names a model `provider/model` (`opencode models`). */
const OPENCODE_MODEL = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\/[A-Za-z0-9][A-Za-z0-9._:/@+-]{0,127}$/;
/** Codex takes a bare model name (`-m gpt-5.1`); no space, never starts with a dash. */
const CODEX_MODEL = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/;

/** The sandbox modes of Codex that keep asking or confine writes. `danger-full-access` is NOT offered. */
const CODEX_SANDBOX_MODES: readonly string[] = ['read-only', 'workspace-write'];
/** The only approval policy ever passed: ask when the sandbox is not enough. `never` is not offered. */
const CODEX_APPROVAL = 'on-request';

const TOOL_NAMES: Record<LaunchTool, string> = { claude: 'Claude Code', opencode: 'OpenCode', codex: 'Codex' };

export function toolName(tool: LaunchTool): string {
  return TOOL_NAMES[tool];
}

/** The permission modes the dialog may offer for a tool: Codex sandbox modes, none for OpenCode (it asks by its own configuration). */
export function toolPermissionModes(tool: OtherTool): readonly string[] {
  return tool === 'codex' ? CODEX_SANDBOX_MODES : [];
}

function modelPattern(tool: OtherTool): RegExp {
  return tool === 'opencode' ? OPENCODE_MODEL : CODEX_MODEL;
}

function assertModelFor(tool: OtherTool, model: string): void {
  if (!modelPattern(tool).test(model)) {
    const example = tool === 'opencode' ? 'anthropic/claude-sonnet-5-5 (opencode models lists them)' : 'gpt-5.1';
    throw new LaunchError('invalid-model', `the model ${JSON.stringify(model.slice(0, 60))} is not a valid ${toolName(tool)} model name`, `use the form ${example}, or leave the model empty to use the default of ${toolName(tool)}`);
  }
}

function assertPermissionModeFor(tool: OtherTool, mode: string): void {
  if (tool === 'opencode') {
    throw new LaunchError('invalid-permission-mode', `OpenCode has no permission mode to pass (${JSON.stringify(mode.slice(0, 60))} refused): its flag --auto approves everything and is never passed`, 'leave the permission mode empty; OpenCode asks according to the permission rules of its own configuration (opencode.json), and you answer in its terminal');
  }
  if (!CODEX_SANDBOX_MODES.includes(mode)) {
    throw new LaunchError('invalid-permission-mode', `the Codex sandbox mode ${JSON.stringify(mode.slice(0, 60))} is not offered`, `use one of ${CODEX_SANDBOX_MODES.join(', ')}, or leave it empty; danger-full-access and every flag that skips approvals are never passed by agent-manager`);
  }
}

function assertPromptFor(tool: OtherTool, prompt: string): void {
  // eslint-disable-next-line no-control-regex
  if (prompt === '' || prompt.length > MAX_PROMPT_CHARS || /[\u0000-\u001f\u007f]/.test(prompt)) {
    throw new LaunchError('invalid-prompt', `the first message for ${toolName(tool)} must be a single line of 1 to ${MAX_PROMPT_CHARS} characters without control characters`, 'shorten it and remove the line breaks (send the long text as a reply once the session runs), or leave it out');
  }
}

/** The program and the arguments for another tool. Unknown option keys, a bypass and malformed values are refused with a message and a fix. */
export function buildToolCommand(tool: LaunchTool, options: ToolLaunchOptions): ToolCommand {
  if (tool === 'claude') {
    throw new LaunchError('invalid-tool', 'Claude Code is not started by the allow-list of other tools', 'Claude Code sessions are started by the stream-json, hc and bg launchers of agent-manager');
  }
  const unknown = Object.keys(options).filter((key) => !OPTION_KEYS.includes(key));
  if (unknown.length > 0) {
    throw new LaunchError('unknown-tool-option', `the option(s) ${unknown.map((key) => JSON.stringify(key.slice(0, 40))).join(', ')} do not exist for ${toolName(tool)}`, `the options are ${OPTION_KEYS.join(', ')}; agent-manager does not forward other flags`);
  }
  const args: string[] = [];
  if (options.model !== undefined) {
    assertModelFor(tool, options.model);
    args.push('-m', options.model);
  }
  if (options.permissionMode !== undefined) {
    assertPermissionModeFor(tool, options.permissionMode);
    args.push('-s', options.permissionMode, '-a', CODEX_APPROVAL);
  }
  if (options.prompt !== undefined) {
    assertPromptFor(tool, options.prompt);
    // OpenCode: the `=` form keeps a text that starts with a dash a value. Codex: the positional prompt after `--`.
    args.push(...(tool === 'opencode' ? [`--prompt=${options.prompt}`] : ['--', options.prompt]));
  }
  const command: ToolCommand = { program: tool, args };
  assertToolArgv(tool, args);
  return command;
}

export function parseTool(value: unknown): LaunchTool {
  const found = LAUNCH_TOOLS.find((tool) => tool === value);
  if (found === undefined) {
    throw new LaunchError('invalid-tool', `the tool ${JSON.stringify(typeof value === 'string' ? value.slice(0, 60) : value)} is not valid`, `use one of ${LAUNCH_TOOLS.join(', ')} (a name from this list, never a program path)`);
  }
  return found;
}

function unknownFlag(tool: OtherTool, arg: string): LaunchError {
  const bypass = /auto|yolo|dangerously|never|danger-full|sandbox|approval|trust/i.test(arg);
  return new LaunchError(
    'unknown-tool-option',
    `the argument ${JSON.stringify(arg.slice(0, 60))} is not in the allow-list of ${toolName(tool)}${bypass ? ' (it changes the permission or sandbox behaviour: never passed)' : ''}`,
    `agent-manager passes only ${tool === 'codex' ? '-m, -s (read-only, workspace-write), -a on-request and the prompt after --' : '-m provider/model and --prompt=<text>'}; set anything else in the configuration of ${toolName(tool)} itself`,
  );
}

/**
 * The last check before `hc run`, whoever built the array: each argument is one of the allowed shapes, a flag outside the lists is refused (a bypass flag
 * among them), `--force` and `-f` are refused with their own code like every other launcher of this repository.
 */
export function assertToolArgv(tool: OtherTool, args: readonly string[]): void {
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === undefined) {
      continue;
    }
    if (arg === '--force' || arg === '-f') {
      throw new LaunchError('force-refused', `the argument ${arg} is refused`, 'agent-manager never passes --force; remove it from the arguments');
    }
    if (arg === '-m') {
      const value = args[index + 1];
      if (value === undefined) {
        throw new LaunchError('invalid-model', '-m has no value', 'give -m a model name, or remove it');
      }
      assertModelFor(tool, value);
      index++;
      continue;
    }
    if (tool === 'codex' && arg === '-s') {
      const value = args[index + 1];
      assertPermissionModeFor(tool, value ?? '');
      index++;
      continue;
    }
    if (tool === 'codex' && arg === '-a') {
      const value = args[index + 1];
      if (value !== CODEX_APPROVAL) {
        throw new LaunchError('invalid-permission-mode', `the Codex approval policy ${JSON.stringify((value ?? '').slice(0, 60))} is not offered`, `only -a ${CODEX_APPROVAL} is passed; never skips every approval and is never passed by agent-manager`);
      }
      index++;
      continue;
    }
    if (tool === 'opencode' && arg.startsWith('--prompt=')) {
      assertPromptFor(tool, arg.slice('--prompt='.length));
      continue;
    }
    if (tool === 'codex' && arg === '--') {
      const prompt = args[index + 1];
      if (prompt === undefined || index + 2 !== args.length) {
        throw new LaunchError('invalid-prompt', 'the arguments after -- must be exactly one prompt', 'pass the first message as a single argument after --');
      }
      assertPromptFor(tool, prompt);
      return;
    }
    throw unknownFlag(tool, arg);
  }
}
