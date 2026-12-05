import { gridClass } from './CardGrid';

export function Skeleton() {
  return (
    <div className={gridClass} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-44 rounded-lg border border-line bg-panel motion-safe:animate-pulse" />
      ))}
    </div>
  );
}
