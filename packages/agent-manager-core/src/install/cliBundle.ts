import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import { getErrorMessage } from '../util/errors.js';
import { replaceFileAtomic } from '../config/fsAtomic.js';
import type { AtomicFs } from '../config/fsAtomic.js';

/**
 * `<config dir>/cli-bundle.json`: where the CLI bundle is, written by the CLI when it registers the module (D78). The staged module lives in the config
 * folder, away from the npm package, so the module backend cannot derive the bundle path; it reads this file to start the daemon (POST /daemon/start, T-35).
 */
export const CLI_BUNDLE_FILE = 'cli-bundle.json';
/** The only file name the module will run: a path to anything else is refused (T-35). */
export const CLI_BUNDLE_NAME = 'agent-manager.cjs';

export interface CliBundleRecord {
  /** The node executable that ran the CLI (process.execPath). */
  node: string;
  /** The absolute path of agent-manager.cjs. */
  bundle: string;
  /** The installed CLI version when written. */
  version: string;
}

export const cliBundlePath = (configDir: string): string => join(configDir, CLI_BUNDLE_FILE);

const REAL_FS: AtomicFs = { writeFile, rename, unlink };

/** Writes the record atomically. Throws AtomicWriteError (names the file and the cause). */
export async function writeCliBundle(configDir: string, record: CliBundleRecord, fs: AtomicFs = REAL_FS): Promise<void> {
  await replaceFileAtomic(cliBundlePath(configDir), `${JSON.stringify(record, null, 2)}\n`, fs);
}

/** A record that cannot be used, with what to do. Never a silent default. */
export class CliBundleError extends Error {
  constructor(
    readonly code: 'cli-bundle-unknown' | 'cli-bundle-invalid',
    message: string,
    readonly fix: string,
  ) {
    super(message);
    this.name = 'CliBundleError';
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const REGISTER_FIX = 'run: agent-manager cli register, then try again';

/**
 * Reads and validates the record: the file exists and parses, `bundle` is an absolute path named agent-manager.cjs that exists as a file, `node` is an
 * absolute path that exists as a file. Throws CliBundleError otherwise.
 */
export async function readCliBundle(configDir: string): Promise<CliBundleRecord> {
  const file = cliBundlePath(configDir);
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
    throw new CliBundleError('cli-bundle-unknown', missing ? `${file} does not exist: the module does not know where the agent-manager CLI is` : `${file} cannot be read (${getErrorMessage(error)})`, REGISTER_FIX);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new CliBundleError('cli-bundle-invalid', `${file} is not valid JSON`, REGISTER_FIX);
  }
  const node = isRecord(parsed) ? parsed['node'] : undefined;
  const bundle = isRecord(parsed) ? parsed['bundle'] : undefined;
  const version = isRecord(parsed) ? parsed['version'] : undefined;
  if (typeof node !== 'string' || typeof bundle !== 'string' || typeof version !== 'string') {
    throw new CliBundleError('cli-bundle-invalid', `${file} must hold {"node", "bundle", "version"} as texts`, REGISTER_FIX);
  }
  if (!isAbsolute(bundle) || basename(bundle).toLowerCase() !== CLI_BUNDLE_NAME) {
    throw new CliBundleError('cli-bundle-invalid', `${file}: "bundle" must be an absolute path to ${CLI_BUNDLE_NAME} (got ${JSON.stringify(bundle.slice(0, 200))}). A source checkout or dev build has no ${CLI_BUNDLE_NAME}`, `install the CLI (npm install -g @wadeck-app/agent-manager-cli), then ${REGISTER_FIX}`);
  }
  if (!isAbsolute(node)) {
    throw new CliBundleError('cli-bundle-invalid', `${file}: "node" must be an absolute path`, REGISTER_FIX);
  }
  for (const [label, path] of [['bundle', bundle], ['node', node]] as const) {
    if (!existsSync(path) || !statSync(path).isFile()) {
      throw new CliBundleError('cli-bundle-invalid', `${file}: "${label}" ${path} does not exist (the CLI was moved or uninstalled)`, REGISTER_FIX);
    }
  }
  return { node, bundle, version };
}
