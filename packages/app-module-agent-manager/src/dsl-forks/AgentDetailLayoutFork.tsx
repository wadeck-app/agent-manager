/**
 * @fork
 * @upstream FlexCenteredLayout
 * @lacks a flex column layout wrapper for the main detail container; VerticalStack does not support min-h-0 or the specific flex growth behavior needed
 * @considered VerticalStack
 */

interface AgentDetailLayoutForkProps {
  children: React.ReactNode;
}

export function AgentDetailLayoutFork({ children }: AgentDetailLayoutForkProps) {
  return (
    <div data-agent-detail="" className="flex min-h-0 flex-1 flex-col">
      {children}
    </div>
  );
}
