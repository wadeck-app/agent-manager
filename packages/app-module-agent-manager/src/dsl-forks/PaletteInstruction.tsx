/**
 * @fork
 * @upstream PickerInstructionText
 * @lacks a styled instruction text in the palette panel (small, muted, padded)
 * @considered nothing (simple paragraph wrapper)
 */

export function PaletteInstruction() {
  return (
    <p className="px-2 py-1 text-xs text-muted">Type a path. Up and Down choose, Tab completes the next folder, Enter picks the highlighted one.</p>
  );
}
