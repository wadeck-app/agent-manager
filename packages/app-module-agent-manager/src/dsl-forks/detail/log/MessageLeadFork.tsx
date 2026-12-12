/**
 * @fork
 * @upstream MessagePrefix
 * @lacks a component that is visually rendered but hidden from screen readers with custom tone styling applied via classes
 * @considered Text (has visuallyHidden but hides from screen, not readers), Icon (requires registered icon name)
 */

export function MessageLeadFork({ prefix, leadClass }: { prefix: string; leadClass: string }) {
  return (
    <span aria-hidden="true" className={`w-3 shrink-0 select-none text-center font-mono ${leadClass}`}>
      {prefix}
    </span>
  );
}
