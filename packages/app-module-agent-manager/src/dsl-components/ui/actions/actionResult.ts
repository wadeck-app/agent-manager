/** What an action that takes time says when it ends: it worked, or it did not and why (the new reason, in a sentence the user can act on). */
export type ActionResult = { ok: true; message?: string } | { ok: false; message: string };

/** What an action may return: nothing (a quick one), or a promise of its result. */
export type ActionOutcome = void | ActionResult | Promise<void | ActionResult>;

/** HH:MM:SS, local time. */
export function clockOf(date: Date): string {
  const two = (value: number): string => String(value).padStart(2, '0');
  return `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
}

/** The line shown after a check: "Checked 12:00:01: still failing: <reason>", or "Checked 12:00:01: <message>" when it worked. */
export function checkedLine(result: ActionResult, at: Date): string {
  const head = `Checked ${clockOf(at)}`;
  if (result.ok) {
    return `${head}: ${result.message ?? 'it worked'}.`;
  }
  const reason = result.message.replace(/\s+/g, ' ').trim();
  return `${head}: still failing: ${reason.length > 160 ? `${reason.slice(0, 157)}...` : reason}`;
}
