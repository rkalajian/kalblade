import { TABS, type TabId } from '../tabs';

export function Tabs({ active, onChange }: { active: TabId; onChange: (tab: TabId) => void }) {
  return (
    <nav aria-label="Sections" className="flex flex-wrap gap-1 border-b border-line">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-current={id === active}
          onClick={() => onChange(id)}
          className="min-h-10 border-b-3 border-transparent px-3 font-semibold transition-colors hover:border-line aria-[current=true]:border-accent"
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
