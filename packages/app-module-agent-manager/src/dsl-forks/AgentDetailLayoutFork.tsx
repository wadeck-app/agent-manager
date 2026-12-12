/**
 * @fork
 * @upstream FlexCenteredLayout
 * @lacks a flex column layout wrapper using native div and Tailwind classes for the main detail container
 * @considered VerticalStack but it does not support min-h-0 or the specific flex growth behavior needed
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
