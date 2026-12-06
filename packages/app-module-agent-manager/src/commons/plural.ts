/** "1 file", "3 files": the count and the matching word. `many` defaults to `one` plus an s (give it for 'registry file' -> 'registry files' only when the plural is irregular, like 'match' -> 'matches'). Shared by the backend texts and the UI. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
