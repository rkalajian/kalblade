import type { Filter } from '../../domain/search';
import { familyName } from '../../domain/systems';
import { Button } from '../ui/Button';

type Props = {
  filter: Filter;
  families: string[];
  addLabel: string;
  canAdd: boolean;
  onChange: (filter: Filter) => void;
  onAdd: () => void;
};

export function FilterBar({ filter, families, addLabel, canAdd, onChange, onAdd }: Props) {
  return (
    <div className="my-4 flex flex-wrap gap-2">
      <input
        type="search"
        className="flex-2 basis-44"
        placeholder="Search names, parts, notes"
        aria-label="Search"
        value={filter.query}
        onChange={(e) => onChange({ ...filter, query: e.target.value })}
      />
      <select
        className="flex-1 basis-40"
        aria-label="Generation"
        value={filter.family}
        onChange={(e) => onChange({ ...filter, family: e.target.value })}
      >
        <option value="">All generations</option>
        {families.map((f) => <option key={f} value={f}>{familyName(f)}</option>)}
      </select>
      <Button variant="primary" onClick={onAdd} disabled={!canAdd}>{addLabel}</Button>
    </div>
  );
}
