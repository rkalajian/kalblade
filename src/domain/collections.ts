/** Replaces the record with the same id in place, or appends it. */
export function upsert<T extends { id: string }>(list: T[], record: T): T[] {
  return list.some((r) => r.id === record.id)
    ? list.map((r) => (r.id === record.id ? record : r))
    : [...list, record];
}
