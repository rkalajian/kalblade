type Option = string | [value: string, label: string];

/** Keeps a stored value selectable even when it is not one of the standard choices. */
export function Options({ options, current }: { options: readonly Option[]; current?: string }) {
  const pairs = options.map((o): [string, string] => (typeof o === 'string' ? [o, o] : o));
  if (current && !pairs.some(([value]) => value === current)) pairs.push([current, current]);
  return pairs.map(([value, label]) => <option key={value} value={value}>{label}</option>);
}
