import { useState } from 'react';
import type { useInventory } from '../hooks/useInventory';
import type { Filter } from '../domain/search';
import { families } from '../domain/systems';
import { TopList } from './beyblades/TopList';
import { GearList } from './gear/GearList';
import { FilterBar } from './layout/FilterBar';
import { Summary } from './layout/Summary';
import { Tabs } from './layout/Tabs';
import { PartList } from './parts/PartList';
import { SystemList } from './systems/SystemList';
import { TABS, type TabId } from './tabs';
import { EmptyState } from './ui/EmptyState';
import { Skeleton } from './ui/Skeleton';

type Props = { store: ReturnType<typeof useInventory> };

/** Summary, sections and cards for the open repository. */
export function Workspace({ store }: Props) {
  const { inventory, state, saving } = store;
  const [tab, setTab] = useState<TabId>('tops');
  const [filter, setFilter] = useState<Filter>({ query: '', family: '' });

  const known = families(inventory);
  const active: Filter = { ...filter, family: known.includes(filter.family) ? filter.family : '' };
  const list = { inventory, filter: active, onEdit: () => {} };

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
        onAdd={() => {}}
      />
      <main>
        {state === 'loading' && <Skeleton />}
        {state === 'idle' && <EmptyState>Choose a repository to see your inventory.</EmptyState>}
        {state === 'ready' && (
          <>
            {tab === 'tops' && <TopList {...list} />}
            {tab === 'parts' && <PartList {...list} />}
            {(tab === 'stadium' || tab === 'accessory') && <GearList kind={tab} {...list} />}
            {tab === 'systems' && <SystemList {...list} />}
          </>
        )}
      </main>
    </>
  );
}
