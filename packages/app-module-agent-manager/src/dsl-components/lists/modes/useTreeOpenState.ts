import { useEffect, useState } from 'react';
import type { AgentRow } from '#dsl-components/data/types.js';
import type { partitionByGroup } from '#dsl-components/logic/list/customGroups.js';
import { agentId } from '#dsl-components/logic/states.js';
import type { FolderNode } from '#dsl-components/logic/list/tree.js';
import type { ListProps } from '../common.js';

type Sections = ReturnType<typeof partitionByGroup>['sections'];

/** The agents that want you: the ones whose sub-agents open by themselves in the `attention` expansion. */
function wantsYou(session: AgentRow): boolean {
  return session.state === 'needs-you' || session.state === 'done';
}

interface TreeOpenInput {
  nodes: readonly FolderNode[];
  sections: Sections;
  /** The folders that hold nothing that needs you (closed by the `attention` expansion). */
  quiet: ReadonlySet<string>;
  selectedId: string | undefined;
  searching: boolean;
  expansion: ListProps['options']['tree']['expansion'];
  groups: ListProps['groups'];
}

/**
 * What is open in the tree: the folders, the custom groups and the sub-agents of an agent. A choice made by hand wins over the `expansion` option; the folder and the
 * group of the selected agent are opened (once per selection); a search opens every folder and group (a match inside a closed one would be invisible).
 */
export function useTreeOpenState({ nodes, sections, quiet, selectedId, searching, expansion, groups }: TreeOpenInput) {
  // Folders and groups the user opened or closed on this page; without a choice the server's collapsed flag decides (and, in the attention expansion, what needs you).
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [groupOverrides, setGroupOverrides] = useState<Record<string, boolean>>({});
  // Agents whose sub-agents the user opened or closed by hand; without a choice the expansion option decides.
  const [openAgents, setOpenAgents] = useState<Record<string, boolean>>({});

  const isOpen = (node: FolderNode): boolean => searching || (overrides[node.cwd] ?? (expansion === 'all' ? true : !quiet.has(node.cwd)));
  const toggleFolder = (node: FolderNode, open: boolean): void => setOverrides((current) => ({ ...current, [node.cwd]: open }));

  useEffect(() => {
    const owner = nodes.find((node) => node.sessions.some((session) => agentId(session) === selectedId));
    if (owner !== undefined) {
      setOverrides((current) => (current[owner.cwd] === undefined ? { ...current, [owner.cwd]: true } : current));
    }
  }, [selectedId, nodes]);
  useEffect(() => {
    const owner = sections.find((section) => section.sessions.some((session) => agentId(session) === selectedId));
    if (owner !== undefined) {
      setGroupOverrides((current) => (current[owner.group.id] === undefined ? { ...current, [owner.group.id]: true } : current));
    }
  }, [selectedId, sections]);

  // A group that needs attention stays open in the attention expansion.
  const groupOpen = (section: Sections[number]): boolean =>
    searching || (groupOverrides[section.group.id] ?? (expansion === 'attention' && (section.rollup === 'needs-you' || section.rollup === 'done' || section.rollup === 'other') ? true : !section.group.collapsed));
  const toggleGroup = (id: string, open: boolean): void => {
    setGroupOverrides((current) => ({ ...current, [id]: open }));
    groups?.update(id, { collapsed: !open });
  };

  const agentsOpen = (session: AgentRow): boolean => openAgents[agentId(session)] ?? (expansion === 'attention' && wantsYou(session));
  const toggleAgents = (sessionId: string, open: boolean): void => setOpenAgents((current) => ({ ...current, [sessionId]: open }));

  return { isOpen, toggleFolder, groupOpen, toggleGroup, agentsOpen, toggleAgents };
}
