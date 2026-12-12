/**
 * @fork
 * @upstream MessagePrefix
 * @lacks a component that is visually rendered but hidden from screen readers with custom tone styling applied via classes
 * @considered Text (has visuallyHidden but hides from screen, not readers), Icon (requires registered icon name)
 */
import { chatClassesOf, type ChatLayoutId } from '../../../commons/chatLayoutClasses.js';

export function MessageLeadFork({ prefix, layout, role }: { prefix: string; layout: ChatLayoutId; role: 'user' | 'assistant' }) {
  return (
    <span aria-hidden="true" className={`w-3 shrink-0 select-none text-center font-mono ${chatClassesOf(layout)[role].leadClass}`}>
      {prefix}
    </span>
  );
}
