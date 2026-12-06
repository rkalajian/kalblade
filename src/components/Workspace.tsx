import { useState } from 'react';
import { NO_OWNER } from '../domain/people';
import type { Filter } from '../domain/search';
import { families } from '../domain/systems';
import type { Commit, useInventory } from '../hooks/useInventory';
import { TopList } from './beyblades/TopList';
import { DeckList } from './decks/DeckList';
import { Editor, type Editing } from './Editor';
import { GearList } from './gear/GearList';
import { FilterBar } from './layout/FilterBar';
import { Breakdown } from './layout/Breakdown';
import { Summary } from './layout/Summary';
import { Tabs } from './layout/Tabs';
import { PartList } from './parts/PartList';
import { PeopleList } from './people/PeopleList';
import { RepoContext } from './photos/RepoContext';
import { SystemList } from './systems/SystemList';
import { TABS, type TabId } from './tabs';
import { EmptyState } from './ui/EmptyState';
import { Skeleton } from './ui/Skeleton';

type Props = { repo: string; store: ReturnType<typeof useInventory>; onCommit: Commit };

/** Summary, sections, cards and the open editor for one repository. */
export function Workspace({ repo, store, onCommit }: Props) {
  const { inventory, state, saving } = store;
  const [tab, setTab] = useState<TabId>('tops');
  const [filter, setFilter] = useState<Filter>({ query: '', family: '' });
  const [editing, setEditing] = useState<Editing | null>(null);

  const known = families(inventory);
  const owners = inventory.people.length ? [NO_OWNER, ...inventory.people.map((p) => p.id)] : [];
  // A choice that has gone, such as after switching repository, falls back to everything.
  const active: Filter = {
    ...filter,
    family: known.includes(filter.family) ? filter.family : '',
    owner: filter.owner && owners.includes(filter.owner) ? filter.owner : '',
  };
  const list = { inventory, filter: active };

  return (
    <RepoContext value={repo}>
      <Summary inventory={inventory} owner={active.owner} />
      {state === 'ready' && <Breakdown inventory={inventory} owner={active.owner} />}
      <Tabs active={tab} onChange={setTab} />
      <FilterBar
        filter={active}
        families={known}
        people={inventory.people}
        addLabel={TABS.find((t) => t.id === tab)!.add}
        canAdd={state === 'ready' && !saving}
        sortable={tab !== 'systems' && tab !== 'people' && tab !== 'decks'}
        onBulk={tab === 'parts' ? () => setEditing({ tab, bulk: true }) : undefined}
        onChange={setFilter}
        onAdd={() => setEditing({ tab })}
      />
      <main>
        {state === 'loading' && <Skeleton />}
        {state === 'idle' && <EmptyState>Choose a repository to see your inventory.</EmptyState>}
        {state === 'ready' && (
          <>
            {tab === 'tops' && <TopList {...list} onEdit={(record) => setEditing({ tab, record })} />}
            {tab === 'decks' && <DeckList {...list} onEdit={(record) => setEditing({ tab, record })} />}
            {tab === 'parts' && <PartList {...list} onEdit={(record) => setEditing({ tab, record })} />}
            {(tab === 'stadium' || tab === 'accessory') && (
              <GearList kind={tab} {...list} onEdit={(record) => setEditing({ tab, record })} />
            )}
            {tab === 'systems' && <SystemList {...list} onEdit={(record) => setEditing({ tab, record })} />}
            {tab === 'people' && <PeopleList {...list} onEdit={(record) => setEditing({ tab, record })} />}
          </>
        )}
      </main>
      {editing && (
        <Editor
          editing={editing}
          inventory={inventory}
          defaultFamily={active.family}
          defaultOwner={active.owner === NO_OWNER ? '' : active.owner ?? ''}
          onSubmit={onCommit}
          onClose={() => setEditing(null)}
        />
      )}
    </RepoContext>
  );
}
