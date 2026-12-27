import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { BgLauncher, parseBackgroundedId } from '../external/BgLauncher.js';
import { SESSIONS_DIR_ENV } from '../../registry/sessionsDir.js';
import { SessionHost } from './SessionHost.js';

/*
 * INTEGRATION test of the adoption of a bg session (#71, research/adopt-bg.md): the real `claude --bg`, the real `claude stop`, the real resume as a Web session.
 * A mock cannot prove that the registry entry carries `kind: bg`, that `agents --json` lists the job with a pid, that `claude stop` ends the process, and that
 * the resumed conversation keeps its id and its memory: this test is the tripwire for a Claude Code release that changes one of them.
 *
 * Gate: AGENT_MANAGER_INTEGRATION=1. Absent: REPORTED as skipped, with the reason in its title. Present: a missing `claude`, a missing real environment or a missing
 * trusted folder FAILS with what to do. \`claude --bg\` refuses a folder whose trust dialog was never accepted and this code never edits ~/.claude.json, so the folder
 * comes from AGENT_MANAGER_BG_TRUSTED_DIR (an existing, empty, already trusted folder).
 * Cost: 2 Haiku prompts (the bg turn, the question of the Web session), one session. The job is removed from the supervisor at the end (`claude rm`, conversation kept).
 */

const GATE = 'AGENT_MANAGER_INTEGRATION';
const FOLDER = 'AGENT_MANAGER_BG_TRUSTED_DIR';
const JOB = 'AGENT_MANAGER_BG_JOB';
const enabled = process.env[GATE] === '1';
const TITLE = enabled
  ? 'a bg session is stopped by claude stop and resumed as a Web session with the same id and memory (real claude, 2 Haiku prompts)'
  : `SKIPPED, set ${GATE}=1 and ${FOLDER}=<trusted empty folder> to run (real claude, 2 Haiku prompts): a bg session is adopted into a Web session`;

function realEnvironment(): NodeJS.ProcessEnv {
  const saved = process.env['AGENT_MANAGER_TEST_REAL_ENV'];
  if (saved === undefined) {
    throw new Error(`${GATE}=1 needs the real environment saved by test-support/guardRealConfig.ts (AGENT_MANAGER_TEST_REAL_ENV): run this test through the vitest config of the package`);
  }
  const real = JSON.parse(saved) as Record<string, string>;
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const name of ['HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'XDG_CONFIG_HOME']) {
    const value = real[name];
    if (value === undefined) {
      delete env[name];
    } else {
      env[name] = value;
    }
  }
  return env;
}

const cleanups: (() => Promise<void> | void)[] = [];
afterAll(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

describe('adopt a bg session against the real claude', () => {
  it.skipIf(!enabled)(TITLE, async () => {
    const env = realEnvironment();
    const version = spawnSync('claude', ['--version'], { env, encoding: 'utf8', windowsHide: true });
    if (version.error !== undefined || version.status !== 0) {
      throw new Error(`${GATE}=1 but \`claude --version\` failed (${version.error?.message ?? `exit ${String(version.status)}: ${version.stderr}`}): install Claude Code and log in, or unset ${GATE}`);
    }
    const cwd = process.env[FOLDER];
    if (cwd === undefined || cwd === '') {
      throw new Error(`${GATE}=1 needs ${FOLDER}: an existing empty folder that Claude Code already trusts (run claude in it once and accept the trust dialog); claude --bg refuses an untrusted folder`);
    }
    const root = mkdtempSync(join(tmpdir(), 'agent-manager-adopt-bg-it-'));
    cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    const configDir = join(root, 'config');
    mkdirSync(configDir, { recursive: true });

    const bg = new BgLauncher({ command: 'claude', env });
    // AGENT_MANAGER_BG_JOB: a job started by hand (claude --bg ... "Remember the secret word ZULU. Reply exactly OK1. No tools."), to spend no new prompt.
    // Else BgLauncher cannot be used (it starts sessions without a prompt: no transcript, nothing to adopt) and the first turn is given on the command line.
    let jobId = process.env[JOB];
    if (jobId === undefined || jobId === '') {
      const started = spawnSync('claude', ['--bg', '--model', 'haiku', '--permission-mode', 'default', '--name', 'am-adopt-bg-it', 'Remember the secret word ZULU. Reply exactly OK1. No tools.'], { env, cwd, encoding: 'utf8', windowsHide: true });
      jobId = parseBackgroundedId(`${started.stdout}
${started.stderr}`);
      if (started.status !== 0 || jobId === undefined) {
        throw new Error(`claude --bg failed (exit ${String(started.status)}): ${started.stdout} ${started.stderr}`);
      }
    }
    const job = jobId;
    cleanups.push(() => bg.remove(job).catch(() => undefined));
    const launched = { jobId: job };
    const listedDeadline = Date.now() + 60_000;
    let id: string | undefined;
    while (id === undefined) {
      id = (await bg.list()).find((agent) => agent.id === jobId)?.sessionId;
      if (id === undefined && Date.now() > listedDeadline) {
        throw new Error(`claude agents never listed the job ${jobId} with a session id`);
      }
      if (id === undefined) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    // The registry folder of the REAL Claude Code (the test isolation redirects the home of this process, not the one of `env`).
    const realHome = env['USERPROFILE'] ?? env['HOME'];
    if (realHome === undefined) {
      throw new Error('neither USERPROFILE nor HOME is in the real environment: cannot find the Claude Code registry');
    }
    const host = new SessionHost({ configDir, claude: { command: 'claude', env: { ...env, [SESSIONS_DIR_ENV]: join(realHome, '.claude', 'sessions') } } });
    cleanups.push(() => host.shutdown());
    await host.init();
    // The registry entry appears with the job, and the turn must be over (idle) before the adoption is free.
    const deadline = Date.now() + 120_000;
    for (;;) {
      const check = await host.adoptCheck(id);
      if (check.state === 'bg' && check.bg?.jobId === launched.jobId && check.blocked === undefined) {
        break;
      }
      if (Date.now() > deadline) {
        throw new Error(`the bg session never became adoptable: ${JSON.stringify(check)}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const adopted = await host.adopt(id, { force: true });
    expect(adopted.from).toBe('bg');
    expect(adopted.session.id).toBe(id);

    const sent = await host.send(id, { text: 'What was the secret word I gave you? Answer with the word only. No tools.', images: [] });
    const end = Date.now() + 180_000;
    for (;;) {
      const view = host.list().find((item) => item.id === id);
      const state = view?.messages.find((message) => message.uuid === sent.uuid)?.state;
      if (state === 'completed') {
        break;
      }
      if (view?.state === 'exited' || state === 'cancelled' || state === 'lost' || Date.now() > end) {
        throw new Error(`the Web session did not answer (state ${String(state)}, session ${String(view?.state)}): claude stderr tail: ${view?.exit?.stderrTail ?? '(none)'}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    // Same conversation: the answer holds the word given to the bg session.
    const answer = host.list().find((item) => item.id === id)?.messages.find((message) => message.uuid === sent.uuid);
    expect(JSON.stringify(answer)).toContain('ZULU');
  });
});
