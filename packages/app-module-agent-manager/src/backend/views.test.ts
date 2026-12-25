import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { SHOW_ALIVE_LABEL, SHOW_ALL_LABEL } from '../commons/showLabels.js';
import { presentSession } from './present.js';
import { makeModule } from './testKit.js';

const packageDir = join(dirname(fileURLToPath(import.meta.url)), '../..');
const viewsDir = join(packageDir, 'src/dsl-views');

interface Point {
  kind: string;
  slot: string;
  path?: string;
  label?: string;
  width?: number;
  view: { type: string; value: string };
}
const manifest = JSON.parse(readFileSync(join(packageDir, 'manifest.json'), 'utf8')) as {
  id?: string;
  title?: string;
  extensionPoints: Point[];
  [key: string]: unknown;
};

const viewFiles = readdirSync(viewsDir).filter((file) => /\.ya?ml$/.test(file));

function parseView(file: string): Record<string, unknown> {
  const parsed = load(readFileSync(join(viewsDir, file), 'utf8'));
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${file} must hold a YAML mapping at its root`);
  }
  return Object.fromEntries(Object.entries(parsed));
}

/** Every value stored under `key` at any depth. */
function collect(node: unknown, key: string, found: unknown[] = []): unknown[] {
  if (Array.isArray(node)) {
    node.forEach((child) => collect(child, key, found));
  } else if (node !== null && typeof node === 'object') {
    for (const [name, child] of Object.entries(node)) {
      if (name === key) {
        found.push(child);
      }
      collect(child, key, found);
    }
  }
  return found;
}

/** Every object whose `$type` is `type`, at any depth. */
function collectNodes(node: unknown, type: string, found: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) {
    node.forEach((child) => collectNodes(child, type, found));
  } else if (node !== null && typeof node === 'object') {
    const record: Record<string, unknown> = Object.fromEntries(Object.entries(node));
    if (record['$type'] === type) {
      found.push(record);
    }
    Object.values(record).forEach((child) => collectNodes(child, type, found));
  }
  return found;
}

type UnknownKeyFinder = (doc: unknown, known: unknown) => { severity: string; message: string; nodePath: string }[];

async function unknownKeyTools(): Promise<{ findUnknownKeys: UnknownKeyFinder; knownKeys: unknown }> {
  const require = createRequire(import.meta.url);
  const walker = (await import('@wadeck-app/dsl-renderer/build/unknownKeys')) as { findUnknownKeys: UnknownKeyFinder };
  const knownKeys: unknown = JSON.parse(readFileSync(require.resolve('@wadeck-app/dsl-ui/known-keys.json'), 'utf8'));
  return { findUnknownKeys: walker.findUnknownKeys, knownKeys };
}

describe('manifest.json', () => {
  it('has the id agent-manager and the title Agents, no version and no backend path (the packaging stamps them), and dslLib holds only the shared ranges', () => {
    expect(manifest.id).toBe('agent-manager');
    expect(manifest.title).toBe('Agents');
    for (const key of ['version', 'backendEntryPath']) {
      expect(manifest, key).not.toHaveProperty(key);
    }
    const dslLib = manifest['dslLib'] as { shared?: Record<string, string>; entry?: string; css?: string };
    expect(Object.keys(dslLib)).toEqual(['shared']);
    expect(Object.keys(dslLib.shared ?? {}).sort()).toEqual(['@wadeck-app/dsl-renderer', '@wadeck-app/dsl-ui', 'react', 'react-router-dom']);
  });

  it('declares the Agents page in the menu (/agents), the Table page (/table), the Guardrails page (/guardrails) and one dashboard widget', () => {
    expect(manifest.extensionPoints.map((p) => `${p.kind}:${p.slot}:${p.path ?? '-'}:${p.label}`)).toEqual(['page:nav:/agents:Agents', 'page:nav:/table:Table', 'page:nav:/guardrails:Guardrails', 'widget:dashboard:-:Agents']);
  });

  it('references each view as ./src/dsl-views/<file>, each file exists, and every file of the folder is referenced', () => {
    const referenced = manifest.extensionPoints.map((p) => p.view.value);
    for (const value of referenced) {
      expect(value).toMatch(/^\.\/src\/dsl-views\/[\w.-]+\.ya?ml$/);
      expect(existsSync(join(packageDir, value)), value).toBe(true);
    }
    expect(referenced.map((v) => v.replace('./src/dsl-views/', '')).sort()).toEqual([...viewFiles].sort());
  });

  it('ships its components through dslLib: the entry module exists and every agent-manager:<Name> used by a view is registered by it', () => {
    expect(existsSync(join(packageDir, 'src/dsl-components/index.ts'))).toBe(true);
    const entries = readFileSync(join(packageDir, 'src/dsl-components/generated/entries.tsx'), 'utf8');
    const registered = [...entries.matchAll(/name: '(\w+)'/g)].map((match) => match[1]);
    const used = viewFiles.flatMap((file) => collect(parseView(file), '$type')).filter((type): type is string => typeof type === 'string' && type.startsWith('agent-manager:'));
    expect(used.length, 'no view uses a component of the module').toBeGreaterThan(0);
    for (const type of used) {
      expect(registered, `${type} is not registered: run npm run entries`).toContain(type.slice('agent-manager:'.length));
    }
  });
});

describe('dsl-views', () => {
  it.each(viewFiles)('%s parses and has a $type', (file) => {
    expect(parseView(file)['$type']).toEqual(expect.any(String));
  });

  // The components of the module itself (agent-manager:<Name>) are not in the dsl-ui key file: their props are checked by the generated entry (knownKeys) and by the tests of the component.
  it.each(viewFiles)('%s holds only keys the installed dsl-ui knows', async (file) => {
    const { findUnknownKeys, knownKeys } = await unknownKeyTools();
    const errors = findUnknownKeys(parseView(file), knownKeys).filter((d) => d.severity === 'error' && !/agent-manager:/.test(d.message));
    expect(errors, errors.map((d) => `${d.nodePath} ${d.message}`).join('\n')).toEqual([]);
  });

  // Guards against a check that passes because it checks nothing (a renamed export, an empty key file).
  it('the key check does flag an unknown key and an unknown component', async () => {
    const { findUnknownKeys, knownKeys } = await unknownKeyTools();
    const found = findUnknownKeys({ $type: 'PageContent', sections: [{ $type: 'Badge', label: 'x', colour: 'red' }, { $type: 'NoSuchThing' }] }, knownKeys);
    expect(found.filter((d) => d.severity === 'error').length).toBeGreaterThanOrEqual(2);
  });

  it.each(viewFiles)('%s is English and ASCII only (UI texts and comments)', (file) => {
    const text = readFileSync(join(viewsDir, file), 'utf8');
    expect(text.replace(/[\x00-\x7f]/g, '')).toBe('');
  });

  const routes = makeModule().routes;
  const urlsOf = (file: string, key: '$sources' | '$actions'): { name: string; method: string; path: string; url: string }[] => {
    const block = (parseView(file)[key] ?? {}) as Record<string, { url: string }>;
    return Object.entries(block).map(([name, spec]) => {
      // A `$type: http` source writes a bare path (a GET); the legacy form and the actions write "METHOD /path".
      const [method = '', rest = ''] = spec.url.startsWith('/') ? ['GET', spec.url] : spec.url.split(' ');
      return { name, method, path: rest.replace(/^\/api\/modules\/agent-manager/, '').split('?')[0]!, url: rest };
    });
  };
  const shape = (path: string): string => path.replace(/\{[^}]+\}/g, ':ref');

  it.each(viewFiles)('%s: every source and action calls a route the module registers (same method, same shape)', (file) => {
    const calls = [...urlsOf(file, '$sources'), ...urlsOf(file, '$actions')].filter((c) => c.url.startsWith('/api/modules/agent-manager'));
    expect(calls.length, `${file} has no call to the module: a view that reads nothing is a mistake here`).toBeGreaterThan(0);
    for (const call of calls) {
      expect(routes.map((route) => route.replace(/:[A-Za-z]+/g, ':ref')), `${file} ${call.name}: ${call.method} ${call.path}`).toContain(`${call.method} ${shape(call.path)}`);
    }
  });

  // The shell glues the params to the url with '?': a url that already has a query AND params became 'a?x=1?label=..' (seen in a browser).
  it.each(viewFiles)('%s: the sources answer errors as data (inlineErrors), so that one failure does not blank the page', (file) => {
    const sources = (parseView(file)['$sources'] ?? {}) as Record<string, { url: string; params?: Record<string, unknown> }>;
    for (const [name, source] of Object.entries(sources).filter(([, spec]) => spec.url.includes('/api/modules/agent-manager'))) {
      const hasParams = Object.keys(source.params ?? {}).some((key) => key !== 'inlineErrors' && !source.url.includes(`{${key}}`));
      if (hasParams && source.url.includes('?')) {
        throw new Error(`${file} ${name}: a url with a query string and params break in the shell; move the query into params`);
      }
      const inline = source.url.includes('inlineErrors=true') || source.params?.['inlineErrors'] === 'true';
      expect(inline, `${file} ${name}`).toBe(true);
    }
  });

  it.each(viewFiles)('%s: every source polls every 5 s (the registry changes without any event in M1b)', (file) => {
    // The read-on-demand sources of the Agents page (grants, rules, backgroundTasks, models, owned) have no `poll`: a typed source polls alone, so they follow the selected session and `refresh(name)` only.
    const onDemand = new Set(['grants', 'rules', 'backgroundTasks', 'models', 'owned']);
    const all = Object.entries((parseView(file)['$sources'] ?? {}) as Record<string, { poll?: string }>);
    const polled = all.filter(([name]) => !onDemand.has(name));
    expect(polled.length).toBeGreaterThan(0);
    for (const [, source] of polled) {
      expect(source.poll).toBe('5s');
    }
    for (const [name, source] of all.filter(([name]) => onDemand.has(name))) {
      expect(source.poll, `${file} ${name}`).toBeUndefined();
    }
  });

  // Typed sources publish and poll alone; the legacy form reloads every source together and publishes only when all answered.
  it.each(['sessions-page.yaml', 'sessions-table.yaml', 'guardrails-page.yaml'])('%s: every source is typed (`$type: http`, bare url, no legacy pollAlone), a missing {session} is skipped not failed', (file) => {
    const sources = Object.entries((parseView(file)['$sources'] ?? {}) as Record<string, { $type?: string; url: string; pollAlone?: unknown; strictParams?: boolean }>);
    expect(sources.length).toBeGreaterThan(0);
    for (const [name, source] of sources) {
      expect(source.$type, name).toBe('http');
      expect(source.url.startsWith('/api/modules/agent-manager/'), name).toBe(true);
      expect(source.pollAlone, name).toBeUndefined();
      expect(source.strictParams, name).toBe(false);
    }
  });

  // A link to a page of this module must land on a page the manifest declares (a typo would give a blank "not found" page in the shell).
  it.each(viewFiles)('%s: every link to this module lands on a page of the manifest', (file) => {
    const pages = manifest.extensionPoints.filter((p) => p.kind === 'page' && p.path !== undefined).map((p) => `/modules/${manifest.id}${p.path === '/' ? '' : p.path}`);
    const links = [...collect(parseView(file), 'href'), ...collect(parseView(file), 'to')].filter((v): v is string => typeof v === 'string' && v.startsWith('/modules/'));
    for (const link of links) {
      const path = link.split('?')[0]!;
      const matches = pages.some((page) => new RegExp(`^${page.replace(/:[A-Za-z0-9_-]+/g, '[^/]+')}$`).test(path));
      expect(matches, `${file}: ${link} is not a page of the manifest (${pages.join(', ')})`).toBe(true);
    }
  });
});

describe('the Agents page', () => {
  const page = (): Record<string, unknown> => parseView('sessions-page.yaml');
  const sections = (): Record<string, unknown>[] => (page()['sections'] as Record<string, unknown>[]) ?? [];

  it('runs the writes of the workspace as $actions handlers (sent by the shell fetcher), each handed to the workspace as a prop, and the manifest declares the CSRF route the shell needs', () => {
    // Each caller writes its own failure (dialog, popover, message): the page adds no second notification.
    const strict = (url: string) => ({ $type: 'http', url, notify: false, notifyFailure: false, strictParams: true, omitUrlParamsFromBody: true });
    const lax = (url: string) => ({ $type: 'http', url, notify: false, notifyFailure: false });
    expect(page()['$actions']).toEqual({
      setDefaultTransport: lax('PUT /api/modules/agent-manager/reply/transport/default'),
      interruptOwned: strict('POST /api/modules/agent-manager/owned/{id}/interrupt'),
      stopOwned: strict('POST /api/modules/agent-manager/owned/{id}/stop'),
      resumeOwned: strict('POST /api/modules/agent-manager/owned/{id}/resume'),
      forgetOwned: strict('POST /api/modules/agent-manager/owned/{id}/forget'),
      setOwnedPermissionMode: strict('POST /api/modules/agent-manager/owned/{id}/permission-mode'),
      startDaemon: lax('POST /api/modules/agent-manager/daemon/start'),
      revokeBypass: strict('POST /api/modules/agent-manager/guardrails/grants/{id}/revoke'),
      addBypass: strict('POST /api/modules/agent-manager/guardrails/sessions/{sessionId}/grants'),
      sendReply: strict('POST /api/modules/agent-manager/sessions/{sessionId}/reply'),
      setSessionTransport: strict('PUT /api/modules/agent-manager/sessions/{sessionId}/reply/transport'),
      sendRemoteReply: strict('POST /api/modules/agent-manager/remote/{peer}/sessions/{sessionId}/reply'),
      wakeRemotePeer: strict('POST /api/modules/agent-manager/remote/{peer}/wake'),
      askRemoteSet: strict('POST /api/modules/agent-manager/remote/{peer}/ask-for-set'),
      sendBatchReply: lax('POST /api/modules/agent-manager/sessions/batch/reply'),
      addBatchBypass: lax('POST /api/modules/agent-manager/guardrails/batch/grants'),
      removeBatchBypass: lax('POST /api/modules/agent-manager/guardrails/batch/revoke'),
      markSession: strict('POST /api/modules/agent-manager/sessions/{sessionId}/marks'),
      setSessionPin: strict('POST /api/modules/agent-manager/sessions/{sessionId}/pin'),
      setSessionSeen: strict('POST /api/modules/agent-manager/sessions/{sessionId}/seen'),
      moveToGroup: strict('POST /api/modules/agent-manager/sessions/{sessionId}/group'),
      createGroup: lax('POST /api/modules/agent-manager/groups'),
      updateGroup: strict('POST /api/modules/agent-manager/groups/{id}'),
      deleteGroup: strict('POST /api/modules/agent-manager/groups/{id}/delete'),
      reorderGroups: lax('POST /api/modules/agent-manager/groups/order'),
      launchOwned: lax('POST /api/modules/agent-manager/owned/launch'),
      forkOwned: lax('POST /api/modules/agent-manager/owned/fork'),
      switchOwned: strict('POST /api/modules/agent-manager/owned/{id}/switch'),
      adoptOwned: strict('POST /api/modules/agent-manager/owned/{id}/adopt'),
      adoptKillOwned: strict('POST /api/modules/agent-manager/owned/{id}/adopt-kill'),
      decideOwnedPermission: strict('POST /api/modules/agent-manager/owned/{id}/permissions/{requestId}'),
      decideHcPermission: strict('POST /api/modules/agent-manager/sessions/{sessionId}/hc-permission'),
    });
    // The reads are `$queries` of `$type: get`: a bare url each (the type gives them the read defaults: no notification, concurrent, strict placeholders).
    expect(page()['$queries']).toEqual({
      readLog: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/log?limit={limit}' },
      readLogAfter: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/log?limit={limit}&after={after}' },
      readLogBefore: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/log?limit={limit}&before={before}' },
      readLogEntry: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/log/entry?key={key}&offset={offset}' },
      readLogEntryResult: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/log/entry?key={key}&offset={offset}&resultOffset={resultOffset}' },
      readLogImage: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/log/image?offset={offset}&index={index}' },
      locateCall: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/log/locate?toolUseId={toolUseId}' },
      readRules: { $type: 'get', url: '/api/modules/agent-manager/guardrails/sessions/{sessionId}/rules' },
      readGrants: { $type: 'get', url: '/api/modules/agent-manager/guardrails/sessions/{sessionId}/grants' },
      readReplyStatus: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/reply/status' },
      readFolderRoots: { $type: 'get', url: '/api/modules/agent-manager/folders/roots' },
      readFolderRecent: { $type: 'get', url: '/api/modules/agent-manager/folders/recent' },
      listFolders: { $type: 'get', url: '/api/modules/agent-manager/folders/list?path={path}' },
      checkFolder: { $type: 'get', url: '/api/modules/agent-manager/folders/check?path={path}' },
      searchFolders: { $type: 'get', url: '/api/modules/agent-manager/folders/search?q={q}' },
      readRemotePeers: { $type: 'get', url: '/api/modules/agent-manager/remote/peers' },
      readReplyStatusAll: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/reply/status?probe=all' },
      readHcPermission: { $type: 'get', url: '/api/modules/agent-manager/sessions/{sessionId}/hc-permission' },
      readOwnedPermissions: { $type: 'get', url: '/api/modules/agent-manager/owned/{sessionId}/permissions' },
      readAdoptCheck: { $type: 'get', url: '/api/modules/agent-manager/owned/{sessionId}/adopt-check' },
      readOlderSessions: { $type: 'get', url: '/api/modules/agent-manager/sessions/older?days={days}' },
    });
    const workspace = sections().find((s) => s['$type'] === 'agent-manager:AgentWorkspace');
    for (const name of ['setDefaultTransport', 'interruptOwned', 'stopOwned', 'resumeOwned', 'forgetOwned', 'setOwnedPermissionMode', 'startDaemon', 'revokeBypass', 'addBypass', 'sendReply', 'setSessionTransport', 'sendBatchReply', 'addBatchBypass', 'removeBatchBypass', 'markSession', 'setSessionPin', 'setSessionSeen', 'moveToGroup', 'createGroup', 'updateGroup', 'deleteGroup', 'reorderGroups', 'launchOwned', 'forkOwned', 'switchOwned', 'adoptOwned', 'adoptKillOwned', 'decideOwnedPermission', 'decideHcPermission', 'readLog', 'readLogAfter', 'readLogBefore', 'readLogEntry', 'readLogEntryResult', 'readLogImage', 'locateCall', 'readRules', 'readGrants', 'readReplyStatus', 'readReplyStatusAll', 'readHcPermission', 'readOwnedPermissions', 'readAdoptCheck', 'readOlderSessions', 'readFolderRoots', 'readFolderRecent', 'listFolders', 'checkFolder', 'searchFolders', 'readRemotePeers', 'sendRemoteReply', 'wakeRemotePeer', 'askRemoteSet']) {
      expect(workspace?.[name]).toBe(`$ctx.${name}`);
    }
    expect((manifest as { csrf?: unknown }).csrf).toEqual({ route: '/csrf' });
  });

  it('is the master-detail workspace, with no A/B test of the layout (the mode is a toggle inside the component)', () => {
    expect(sections().filter((s) => s['$type'] === 'AbTest')).toEqual([]);
    const workspace = sections().filter((s) => s['$type'] === 'agent-manager:AgentWorkspace');
    expect(workspace).toHaveLength(1);
    // It gets the rows of the page source and the overview of the guardrails source (the page owns both polls; the component makes no request for them) and its own props only.
    expect(workspace[0]).toEqual({ $type: 'agent-manager:AgentWorkspace', $if: '$sources.sessions.ok', sessions: '$sources.sessions.sessions', userStateError: '$sources.sessions.userStateError', customGroups: '$sources.sessions.customGroups', hiddenDead: '$sources.sessions.hiddenDead', ownedError: '$sources.sessions.ownedError', ownedErrorText: '$sources.sessions.ownedErrorText', unreadableText: '$sources.sessions.unreadableText', guardrailsErrorText: '$sources.sessions.guardrailsErrorText', ownedDownText: '$sources.sessions.ownedDownText', ownedStateErrorText: '$sources.sessions.ownedStateErrorText', daemonStaleText: '$sources.sessions.daemonStaleText', guardrails: '$sources.guardrails', grants: '$sources.grants', rules: '$sources.rules', backgroundTasks: '$sources.backgroundTasks', models: '$sources.models', owned: '$sources.owned', setDefaultTransport: '$ctx.setDefaultTransport', interruptOwned: '$ctx.interruptOwned', stopOwned: '$ctx.stopOwned', resumeOwned: '$ctx.resumeOwned', forgetOwned: '$ctx.forgetOwned', setOwnedPermissionMode: '$ctx.setOwnedPermissionMode', startDaemon: '$ctx.startDaemon', revokeBypass: '$ctx.revokeBypass', addBypass: '$ctx.addBypass', sendReply: '$ctx.sendReply', setSessionTransport: '$ctx.setSessionTransport', sendBatchReply: '$ctx.sendBatchReply', addBatchBypass: '$ctx.addBatchBypass', removeBatchBypass: '$ctx.removeBatchBypass', markSession: '$ctx.markSession', setSessionPin: '$ctx.setSessionPin', setSessionSeen: '$ctx.setSessionSeen', moveToGroup: '$ctx.moveToGroup', createGroup: '$ctx.createGroup', updateGroup: '$ctx.updateGroup', deleteGroup: '$ctx.deleteGroup', reorderGroups: '$ctx.reorderGroups', launchOwned: '$ctx.launchOwned', forkOwned: '$ctx.forkOwned', switchOwned: '$ctx.switchOwned', adoptOwned: '$ctx.adoptOwned', adoptKillOwned: '$ctx.adoptKillOwned', decideOwnedPermission: '$ctx.decideOwnedPermission', decideHcPermission: '$ctx.decideHcPermission', readLog: '$ctx.readLog', readLogAfter: '$ctx.readLogAfter', readLogBefore: '$ctx.readLogBefore', readLogEntry: '$ctx.readLogEntry', readLogEntryResult: '$ctx.readLogEntryResult', readLogImage: '$ctx.readLogImage', locateCall: '$ctx.locateCall', readRules: '$ctx.readRules', readGrants: '$ctx.readGrants', readReplyStatus: '$ctx.readReplyStatus', readReplyStatusAll: '$ctx.readReplyStatusAll', readHcPermission: '$ctx.readHcPermission', readOwnedPermissions: '$ctx.readOwnedPermissions', readAdoptCheck: '$ctx.readAdoptCheck', readOlderSessions: '$ctx.readOlderSessions', readFolderRoots: '$ctx.readFolderRoots', readFolderRecent: '$ctx.readFolderRecent', listFolders: '$ctx.listFolders', checkFolder: '$ctx.checkFolder', searchFolders: '$ctx.searchFolders', readRemotePeers: '$ctx.readRemotePeers', sendRemoteReply: '$ctx.sendRemoteReply', wakeRemotePeer: '$ctx.wakeRemotePeer', askRemoteSet: '$ctx.askRemoteSet' });
    expect(readFileSync(join(viewsDir, 'sessions-page.yaml'), 'utf8')).not.toMatch(/sessions-layout|layout-(groups|inbox|tree|cards|palette)-style|DataTable/);
  });

  // The routes refuse a body field they do not know: a field the URL consumed ({id}) must not be repeated in the body (dsl-renderer omitUrlParamsFromBody).
  it('every $actions entry whose url has a {placeholder} declares omitUrlParamsFromBody: true, and no other one does', () => {
    const actions = Object.entries((page()['$actions'] ?? {}) as Record<string, { url: string; omitUrlParamsFromBody?: unknown }>);
    expect(actions.length).toBeGreaterThan(0);
    const missing = actions.filter(([, spec]) => /\{[^}]+\}/.test(spec.url) && spec.omitUrlParamsFromBody !== true).map(([name]) => name);
    expect(missing, `$actions with a {placeholder} in the url and no omitUrlParamsFromBody: true (the page would send the placeholder field in the body too, which the route refuses): ${missing.join(', ')}`).toEqual([]);
    const useless = actions.filter(([, spec]) => !/\{[^}]+\}/.test(spec.url) && spec.omitUrlParamsFromBody !== undefined).map(([name]) => name);
    expect(useless, `$actions without a {placeholder} in the url that set omitUrlParamsFromBody: ${useless.join(', ')}`).toEqual([]);
  });

  it('uses the full page width (the workspace stretches itself over the frame padding)', () => {
    expect(page()['maxWidth']).toBe('full');
  });

  it('keeps no trace of the removed herdr layout', () => {
    expect(readFileSync(join(viewsDir, 'sessions-page.yaml'), 'utf8')).not.toMatch(/herdrError|\$sources\.sessions\.herdr\b|pinSession|markSeen/);
  });

  it('the dead sessions filter is a URL parameter (show) that reaches the source, default alive', () => {
    const sources = page()['$sources'] as Record<string, { params: Record<string, string> }>;
    expect(sources['sessions']?.params['show']).toBe('$urlParam.show');
    // The filter itself is in the workspace toolbar (useUrlParam('show')) and on the table page (CompactSelect urlParam).
    expect(collect(parseView('sessions-table.yaml'), 'urlParam')).toContain('show');
  });

  it('draws the table with the module component (state chips of the Agents page, neutral harness), never a raw colour', () => {
    const page = readFileSync(join(viewsDir, 'sessions-table.yaml'), 'utf8');
    expect(page).toContain('$type: agent-manager:SessionsTable');
    expect(page).toContain('rows: $sources.sessions.sessions');
    expect(page).toContain('hiddenText: $sources.sessions.hiddenText');
    expect(page).not.toMatch(/DataTable|tableColumns|#[0-9a-fA-F]{3,6}\b|rgb\(|bg-[a-z]+-\d{3}/);
  });

  it('opens with the module title (16 px like the Agents page), not the 24 px page header, and carries the notices button of the page (never an inline stack)', () => {
    for (const file of ['sessions-table.yaml', 'guardrails-page.yaml']) {
      const nodes = ((parseView(file)['sections'] as Record<string, unknown>[]) ?? []);
      expect(nodes[0]?.['$type'], file).toBe('agent-manager:PageTitle');
      expect(JSON.stringify(nodes), file).not.toContain('"PageHeader"');
    }
    // The notices are behind a button of the title line (no inline stack): no page draws the old PageNotices line.
    for (const file of ['sessions-table.yaml', 'sessions-page.yaml', 'guardrails-page.yaml']) {
      expect(readFileSync(join(viewsDir, file), 'utf8'), file).not.toContain('agent-manager:PageNotices');
    }
    const titleOf = (file: string): Record<string, unknown> | undefined => ((parseView(file)['sections'] as Record<string, unknown>[]) ?? []).find((s) => s['$type'] === 'agent-manager:PageTitle');
    expect(titleOf('sessions-table.yaml')).toMatchObject({ errorText: '$sources.sessions.errorText', unreadableText: '$sources.sessions.unreadableText' });
    expect(titleOf('guardrails-page.yaml')).toMatchObject({ guardrails: '$sources.overview' });
    // On the Agents page the workspace (and its toolbar button) is not drawn when the registry cannot be listed: a title line carries the button then, and only then.
    expect(titleOf('sessions-page.yaml')).toMatchObject({ errorText: '$sources.sessions.errorText', $if: '$sources.sessions.errorText' });
  });

  it('surfaces the errors and the unreadable files as badges, not as an empty list', () => {
    const text = readFileSync(join(viewsDir, 'sessions-page.yaml'), 'utf8');
    expect(text).toContain('$sources.sessions.errorText');
    expect(text).toContain('$sources.sessions.unreadableText');
  });
});

describe('the Agents table page', () => {
  const table = (): Record<string, unknown> => parseView('sessions-table.yaml');
  const sections = (): Record<string, unknown>[] => (table()['sections'] as Record<string, unknown>[]) ?? [];

  it('says on the page itself what feeds it today, short and true: registry plus daemon-owned sessions, no word about hooks (dropped by decision)', () => {
    const note = sections().flatMap((s) => collect(s, 'text'));
    expect(note).toContain('Sessions from the Claude Code registry (pid-only liveness) and the sessions owned by the agent-manager daemon, refreshed every 5 seconds. The log, the replies and the launch actions are on the Agents page.');
    expect(note.join(' ')).not.toMatch(/M1b|planned|[Hh]ooks|not built|SSE/);
  });

  it('words the Sessions-to-show filter like the Agents toolbar (one shared constant)', () => {
    const select = collectNodes(table(), 'CompactSelect').find((node) => node['urlParam'] === 'show');
    expect(select?.['placeholder']).toBe(SHOW_ALIVE_LABEL);
    expect(select?.['options']).toEqual([{ value: 'all', label: SHOW_ALL_LABEL }]);
  });

  it('the Guardrails subtitle says what the page does today, not "read-only for now"', () => {
    const title = ((parseView('guardrails-page.yaml')['sections'] as Record<string, unknown>[]) ?? []).find((s) => s['$type'] === 'agent-manager:PageTitle');
    const subtitle = String(title?.['subtitle']);
    expect(subtitle).not.toMatch(/for now|still granted/);
    expect(subtitle).toContain('Permissions tab');
  });

  it('holds the table of the sessions and the dead-session filter, with no button back (the side menu is the way)', () => {
    expect(sections().some((s) => s['$type'] === 'agent-manager:SessionsTable' && s['rows'] === '$sources.sessions.sessions')).toBe(true);
    expect(collect(table(), 'urlParam')).toContain('show');
    expect(JSON.stringify(table())).not.toContain('ButtonLink');
  });

  it('reads the same source as the Agents page (same URL and parameters), errors answered as data', () => {
    const own = table()['$sources'] as Record<string, { url: string; params: Record<string, string> }>;
    const other = parseView('sessions-page.yaml')['$sources'] as Record<string, { url: string; params: Record<string, string> }>;
    expect(own['sessions']).toEqual(other['sessions']);
    expect(own['sessions']?.params['inlineErrors']).toBe('true');
  });
});
