import { readFile } from 'node:fs/promises';
import { getErrorMessage } from '../../util/errors.js';

/*
 * Is a folder trusted by Claude Code? An interactive `claude` (the hc host) in a folder that is not trusted stops on the trust dialog (cursor on "No, exit"):
 * the terminal would never register and the launch would time out, after the old host was already stopped (measured, research/adopt-host-switch.md a9). So the
 * switch to hc checks it BEFORE stopping anything. Source of the fact: `projects["<path with forward slashes>"].hasTrustDialogAccepted` of `~/.claude.json`
 * (read only, never written). Claude Code honours a trusted ANCESTOR: in a new folder under a trusted one no dialog appears, even when an entry in between
 * is `false` (measured, research/folder-trust.md), and it then writes an entry `false` for the folder itself, so the user can never make the folder's own
 * entry `true`. So the folder is trusted when it or ANY ancestor is accepted; `via` names the nearest ancestor that granted it (the key as written in the
 * file), absent when the folder's own entry did.
 */

export type FolderTrust = { trusted: true; via?: string } | { trusted: false; reason: string };

function keyOf(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+$/, '');
}

/** The folder and its parents, nearest first (the folder, its parent, and so on up to the root). */
function chain(path: string): string[] {
  const keys: string[] = [];
  let current = keyOf(path);
  while (current !== '' && !keys.includes(current)) {
    keys.push(current);
    const cut = current.lastIndexOf('/');
    current = cut <= 0 ? '' : current.slice(0, cut);
  }
  return keys;
}

export async function checkFolderTrust(cwd: string, claudeJsonPath: string): Promise<FolderTrust> {
  let text: string;
  try {
    text = await readFile(claudeJsonPath, 'utf8');
  } catch (error) {
    return { trusted: false, reason: `Claude Code's config file ${claudeJsonPath} cannot be read (${getErrorMessage(error)}), so it cannot be checked that ${cwd} is trusted. Open claude once in that folder and accept the trust dialog (cd "${cwd}" and run claude), then retry` };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return { trusted: false, reason: `Claude Code's config file ${claudeJsonPath} is not valid JSON (${getErrorMessage(error)}), so it cannot be checked that ${cwd} is trusted. Fix or restore the file (agent-manager never edits it), then retry` };
  }
  const projects: unknown = typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'projects') : undefined;
  // lower-cased normalised key -> the key as written, and whether it is accepted
  const trusted = new Map<string, { key: string; accepted: boolean }>();
  if (typeof projects === 'object' && projects !== null) {
    for (const [key, value] of Object.entries(projects)) {
      trusted.set(keyOf(key).toLowerCase(), { key, accepted: typeof value === 'object' && value !== null && Reflect.get(value, 'hasTrustDialogAccepted') === true });
    }
  }
  const [own, ...ancestors] = chain(cwd);
  if (own !== undefined && trusted.get(own.toLowerCase())?.accepted === true) {
    return { trusted: true };
  }
  for (const ancestor of ancestors) {
    const entry = trusted.get(ancestor.toLowerCase());
    if (entry?.accepted === true) {
      return { trusted: true, via: entry.key };
    }
  }
  return { trusted: false, reason: `the folder ${cwd} is not trusted by Claude Code: an interactive claude there would stop on the trust dialog and never start. Trust it once: cd "${cwd}", run claude and accept the dialog (it is then stored in ${claudeJsonPath}), then retry` };
}
