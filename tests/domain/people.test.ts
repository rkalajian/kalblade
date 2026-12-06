import { describe, expect, it } from 'vitest';
import { mergeBackup } from '../../src/domain/backup';
import { toCsv } from '../../src/domain/csv';
import { summarize, totalOf } from '../../src/domain/math';
import { deletePerson, savePerson, savePart, saveTop, type Result, type TopInput } from '../../src/domain/mutations';
import { NO_OWNER, ownedBy, personName } from '../../src/domain/people';
import { emptyInventory, parseInventory, type Inventory } from '../../src/domain/schema';
import { filterParts, filterTops } from '../../src/domain/search';
import { sample } from '../fixtures/inventory';

let n = 0;
const id = () => `id${++n}`;
const must = (r: Result) => {
  if (!r.ok) throw new Error(r.error);
  return r.inventory;
};
const household = (): Inventory => ({ ...sample(), people: [{ id: 'sam', name: 'Sam' }, { id: 'alex', name: 'Alex' }] });
const details = { brand: 'Hasbro', condition: 'Used', paid: null, value: null, notes: '', ownerId: 'sam' };

describe('loading', () => {
  it('reads a file written before people existed', () => {
    const old = { parts: [], tops: [], gear: [], systems: [] };
    expect(parseInventory(old)!.people).toEqual([]);
  });
  it('keeps valid people and does not refuse the file over a bad entry', () => {
    const file = { ...sample(), people: [{ id: 'sam', name: 'Sam', color: 'red' }, { name: 3 }] };
    expect(parseInventory(file)!.people).toEqual([{ id: 'sam', name: 'Sam', color: 'red' }]);
    expect(parseInventory({ ...sample(), people: 'x' })!.people).toEqual([]);
  });
});

describe('managing people', () => {
  it('adds and renames a person', () => {
    const added = must(savePerson(emptyInventory(), { name: '  Sam ' }, () => 'sam'));
    expect(added.people).toEqual([{ id: 'sam', name: 'Sam' }]);
    expect(must(savePerson(added, { id: 'sam', name: 'Sammy' }, id)).people).toEqual([{ id: 'sam', name: 'Sammy' }]);
  });
  it.each([['', 'Enter a name.'], ['alex', 'That name is already in the list.']])('refuses the name %o', (name, error) => {
    expect(savePerson(household(), { id: 'sam', name }, id)).toEqual({ ok: false, error });
  });
  it('deletes only someone who owns nothing', () => {
    const inv = household();
    inv.gear[0]!.ownerId = 'sam';
    expect(deletePerson(inv, 'sam')).toEqual({ ok: false, error: 'This person owns items. Give those another owner first.' });
    expect(must(deletePerson(inv, 'alex')).people.map((p) => p.id)).toEqual(['sam']);
  });
});

describe('ownership', () => {
  it('saves the owner on a record', () => {
    const inv = must(savePart(household(), { ...details, name: 'Point', fam: 'X', slot: 'Bit', color: '', qty: 1 }, id));
    expect(inv.parts.at(-1)!.ownerId).toBe('sam');
  });
  it('gives a typed part the Beyblade owner instead of taking another person’s spare', () => {
    const start = household();
    start.parts[0]!.ownerId = 'alex';
    const input: TopInput = { ...details, name: 'Fresh', sys: 'bx', spin: 'Right', picks: [{ slot: 'Blade', choice: '__new', newName: 'Dran Sword' }] };
    const inv = must(saveTop(start, input, id));
    expect(inv.parts[0]!.qty).toBe(3);
    expect(inv.parts.at(-1)).toMatchObject({ name: 'Dran Sword', ownerId: 'sam', qty: 1 });
  });
  it('names owners, including one that has gone', () => {
    const inv = household();
    expect([personName(inv, 'sam'), personName(inv, undefined), personName(inv, 'gone')]).toEqual(['Sam', '', '(missing person)']);
  });
  it('filters by person or by nobody', () => {
    const inv = household();
    inv.tops[0]!.ownerId = 'sam';
    expect(filterTops(inv, { query: '', family: '', owner: 'sam' }).map((t) => t.name)).toEqual(['First']);
    expect(filterTops(inv, { query: '', family: '', owner: NO_OWNER }).map((t) => t.name)).toEqual(['Second']);
    expect(filterTops(inv, { query: 'sam', family: '' }).map((t) => t.name)).toEqual(['First']);
    inv.parts[1]!.ownerId = 'alex';
    expect(filterParts(inv, { query: '', family: '', owner: 'alex' }).map((p) => p.name)).toEqual(['3-60']);
  });
  it('splits the total between owners without counting anything twice', () => {
    const inv = household();
    inv.parts[0]!.ownerId = 'sam';
    inv.tops[1]!.ownerId = 'alex';
    inv.gear[0]!.ownerId = 'alex';
    const share = (owner: string) => totalOf(inv, 'value', ownedBy(owner));
    expect([share('sam'), share('alex'), share(NO_OWNER)]).toEqual([20, 60, 0]);
    expect(share('sam') + share('alex') + share(NO_OWNER)).toBe(totalOf(inv, 'value'));
    expect(summarize(inv, 'alex')[0]).toEqual({ value: '1', label: 'built Beyblades' });
  });
});

describe('export and restore', () => {
  it('writes the owner name to CSV', () => {
    const inv = household();
    inv.parts[0]!.ownerId = 'sam';
    expect(toCsv(inv).split('\r\n')[3]!.endsWith('"Sam","","",""')).toBe(true);
  });
  it('restores people from a backup', () => {
    const { inventory } = mergeBackup(sample(), household());
    expect(inventory.people.map((p) => p.name)).toEqual(['Sam', 'Alex']);
  });
});
