/** Old or hand-edited files may hold anything in a text field. Shows it without losing it. */
export function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
