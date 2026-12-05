import { useState } from 'react';
import type { Filter } from '../domain/search';
import { families } from '../domain/systems';
import type { Commit, useInventory } from '../hooks/useInventory';
import { TopList } from './beyblades/TopList';
import { Editor, type Editing } from './Editor';
import { GearList } from './gear/GearList';
import { FilterBar } from './layout/FilterBar';
import { Summary } from './layout/Summary';
import { Tabs } from './layout/Tabs';
import { PartList } from './parts/PartList';
import { SystemList } from './systems/SystemList';
import { TABS, type TabId } from './tabs';
import { EmptyState } from './ui/EmptyState';
import { Skeleton } from './ui/Skeleton';

type Props = { store: ReturnType<typeof useInventory>; onCommit: Commit };

/** Summary, sections, cards and the open editor for one repository. */
export function Workspace({ store, onCommit }: Props) {
  const { inventory, state, saving } = store;
  const [tab, setTab] = useState<TabId>('tops');
  const [filter, setFilter] = useState<Filter>({ query: '', family: '' });
  const [editing, setEditing] = useState<Editing | null>(null);

  const known = families(inventory);
  const active: Filter = { ...filter, family: known.includes(filter.family) ? filter.family : '' };
  const list = { inventory, filter: active };

  return (
    <>
      <Summary inventory={inventory} />
      <Tabs active={tab} onChange={setTab} />
      <FilterBar
        filter={active}
        families={known}
        addLabel={TABS.find((t) => t.id === tab)!.add}
        canAdd={state === 'ready' && !saving}
        onChange={setFilter}
        onAdd={() => setEditing({ tab })}
      />
      <main>
        {state === 'loading' && <Skeleton />}
        {state === 'idle' && <EmptyState>Choose a repository to see your inventory.</EmptyState>}
        {state === 'ready' && (
          <>
            {tab === 'tops' && <TopList {...list} onEdit={(record) => setEditing({ tab, record })} />}
            {tab === 'parts' && <PartList {...list} onEdit={(record) => setEditing({ tab, record })} />}
            {(tab === 'stadium' || tab === 'accessory') && (
              <GearList kind={tab} {...list} onEdit={(record) => setEditing({ tab, record })} />
            )}
            {tab === 'systems' && <SystemList {...list} onEdit={(record) => setEditing({ tab, record })} />}
          </>
        )}
      </main>
      {editing && (
        <Editor
          editing={editing}
          inventory={inventory}
          defaultFamily={active.family}
          onSubmit={onCommit}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
