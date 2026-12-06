import { describe, expect, it } from 'vitest';
import { applyChanges, diffInventory, mergeChanges } from '../../src/domain/changes';
import { checkDeck, deckSlots, formatOf } from '../../src/domain/decks';
import { deleteDeck, deleteTop, saveDeck } from '../../src/domain/mutations';
import { filterDecks } from '../../src/domain/search';
import { mergeBackup, parseBackup, toBackup } from '../../src/domain/backup';
import { parseInventory, type Inventory } from '../../src/domain/schema';
import { sample } from '../fixtures/inventory';

let n = 0;
const id = () => `d${++n}`;

/** Three complete Beyblades with different parts, plus the sample's two. */
function collection(): Inventory {
  const inv = sample();
  const part = (pid: string, name: string, slot: string) => ({ id: pid, name, fam: 'X', slot, qty: 1 });
  inv.parts.push(part('b1', 'Wizard', 'Blade'), part('r1', '4-60', 'Ratchet'), part('i1', 'Point', 'Bit'),
    part('b2', 'Knight', 'Blade'), part('r2', '5-70', 'Ratchet'), part('i2', 'Rush', 'Bit'),
    part('b3', 'Hells', 'Blade'), part('r3', '3-80', 'Ratchet'), part('i3', 'Flat', 'Bit'));
  inv.tops = [
    { id: 'a', name: 'Alpha', sys: 'bx', slots: { Blade: 'b1', Ratchet: 'r1', Bit: 'i1' } },
    { id: 'b', name: 'Beta', sys: 'bx', slots: { Blade: 'b2', Ratchet: 'r2', Bit: 'i2' } },
    { id: 'c', name: 'Gamma', sys: 'bx', slots: { Blade: 'b3', Ratchet: 'r3', Bit: 'i3' } },
  ];
  return inv;
}
const deck = (slots: string[]) => ({ id: 'k', name: 'Deck', format: 'wbo3', slots });

describe('checkDeck', () => {
  it('passes three different, complete Beyblades', () => {
    expect(checkDeck(collection(), deck(['a', 'b', 'c']))).toEqual([]);
  });
  it('reports empty slots and Beyblades that have gone', () => {
    expect(checkDeck(collection(), deck(['a', '', 'gone']))).toEqual([
      'Slot 2 is empty.',
      'Slot 3 holds a Beyblade that no longer exists.',
    ]);
  });
  it('reports the same Beyblade twice once, without also repeating its parts', () => {
    expect(checkDeck(collection(), deck(['a', 'b', 'a']))).toEqual(['Alpha is in slots 1 and 3.']);
  });
  it('reports an incomplete Beyblade', () => {
    const inv = collection();
    delete inv.tops[1]!.slots.Bit;
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual(['Beta (slot 2) is missing Bit.']);
  });
  it('allows a slot built into another part, and optional parts left out', () => {
    const inv = collection();
    inv.tops[1]!.slots.Bit = '__na';
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual([]);
  });
  it('reports a part used in two Beyblades, even from separate records with the same name', () => {
    const inv = collection();
    inv.parts.push({ id: 'b1b', name: ' wizard ', fam: 'X', slot: 'Blade', qty: 1 });
    inv.tops[2]!.slots.Blade = 'b1b';
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual(['Wizard (Blade) is used in slots 1 and 3.']);
  });
  it('treats a different type with the same name as a different part', () => {
    const inv = collection();
    inv.parts.find((p) => p.id === 'i3')!.name = 'Wizard';
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual([]);
  });
  it('lists several repeated parts', () => {
    const inv = collection();
    Object.assign(inv.tops[1]!.slots, { Blade: 'b1', Ratchet: 'r1' });
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual([
      'Wizard (Blade) is used in slots 1 and 2.',
      '4-60 (Ratchet) is used in slots 1 and 2.',
    ]);
  });
});

describe('Beyblade X rules', () => {
  /** Turns a Beyblade into a Custom (CX) one with its own main and assist blades and the given lock chip. */
  const custom = (inv: Inventory, topId: string, chip: { id: string; name: string }) => {
    const top = inv.tops.find((t) => t.id === topId)!;
    inv.parts.push(
      { id: topId + 'm', name: topId + ' main', fam: 'X', slot: 'Main Blade', qty: 1 },
      { id: topId + 'a', name: topId + ' assist', fam: 'X', slot: 'Assist Blade', qty: 1 },
      { id: chip.id, name: chip.name, fam: 'X', slot: 'Lock Chip', qty: 1 },
    );
    delete top.slots.Blade;
    Object.assign(top.slots, { 'Lock Chip': chip.id, 'Main Blade': topId + 'm', 'Assist Blade': topId + 'a' });
    top.sys = 'cx';
  };

  it('lets basic lock chips repeat but not metal ones', () => {
    const inv = collection();
    custom(inv, 'a', { id: 'lc1', name: 'Basic Wizard' });
    custom(inv, 'b', { id: 'lc2', name: 'Basic Wizard' });
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual([]);
    inv.parts.find((p) => p.id === 'lc1')!.name = 'Valkyrie';
    inv.parts.find((p) => p.id === 'lc2')!.name = 'valkyrie';
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual(['Valkyrie (Lock Chip) is used in slots 1 and 2.']);
  });
  it('does not let the two Lightning L-Drago blades share a deck', () => {
    const inv = collection();
    inv.parts.find((p) => p.id === 'b1')!.name = 'Lightning L-Drago (Rapid-Hit Type)';
    inv.parts.find((p) => p.id === 'b2')!.name = 'Lightning L-Drago (Upper Type)';
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual(['Lightning L-Drago (Blade) is used in slots 1 and 2.']);
  });
  it('rejects Beyblades from other generations', () => {
    const inv = collection();
    inv.tops[0]!.sys = 'bs';
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toContain('Alpha (slot 1) is not a Beyblade X Beyblade.');
  });
  it('rejects the banned MN bit', () => {
    const inv = collection();
    inv.parts.find((p) => p.id === 'i2')!.name = 'MN';
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual(['Beta (slot 2) uses the banned MN (Metal Needle) bit.']);
  });
  it('rejects Gravity with Eclipse', () => {
    const inv = collection();
    custom(inv, 'a', { id: 'lc', name: 'Chip' });
    inv.parts.find((p) => p.id === 'am')!.name = 'Eclipse';
    inv.parts.find((p) => p.id === 'aa')!.name = 'Gravity';
    expect(checkDeck(inv, deck(['a', 'b', 'c']))).toEqual(['Alpha (slot 1) combines Gravity with Eclipse, which is not allowed.']);
  });
  it('allows a counter-battle deck of fewer than three, but not none', () => {
    const counter = (slots: string[]) => ({ id: 'k', name: 'Deck', format: 'wbo-counter', slots });
    expect(checkDeck(collection(), counter(['a', '', '']))).toEqual([]);
    expect(checkDeck(collection(), counter(['', '', '']))).toEqual(['Add at least one Beyblade.']);
    expect(checkDeck(collection(), counter(['a', 'a', '']))).toEqual(['Alpha is in slots 1 and 2.']);
  });
});

/** Metal Fight and Burst Beyblades built from the given system, one part per slot. */
function built(inv: Inventory, id: string, sys: string, fam: string, slots: Record<string, string>) {
  const record: Record<string, string> = {};
  for (const [slot, name] of Object.entries(slots)) {
    const pid = `${id}-${slot}`;
    inv.parts.push({ id: pid, name, fam, slot, qty: 1 });
    record[slot] = pid;
  }
  inv.tops.push({ id, name: id, sys, slots: record });
}
const metal = (face: string, wheel: string) => ({
  'Face Bolt': face, 'Energy Ring': 'Ring ' + wheel, 'Fusion Wheel': wheel, 'Spin Track': 'Track ' + wheel, 'Performance Tip': 'Tip ' + wheel,
});
const burst = (chip: string, layer: string, frame?: string) => ({
  'Energy Layer': layer, 'Level Chip': chip, 'Forge Disc': 'Disc ' + layer, ...(frame ? { 'Disc Frame': frame } : {}), Driver: 'Driver ' + layer,
});

describe('Metal Fight rules', () => {
  const inv = () => ({ ...sample(), parts: [], tops: [] }) as Inventory;
  const mdeck = (slots: string[], format = 'metal3') => ({ id: 'k', name: 'M', format, slots });

  it('lets Faces repeat but not other parts', () => {
    const i = inv();
    built(i, 'a', 'mf', 'Metal', metal('Face', 'Dragoon'));
    built(i, 'b', 'mf', 'Metal', metal('Face', 'Pegasus'));
    built(i, 'c', 'mf', 'Metal', metal('Face', 'Leone'));
    expect(checkDeck(i, mdeck(['a', 'b', 'c']))).toEqual([]);
    i.parts.find((p) => p.id === 'c-Fusion Wheel')!.name = 'pegasus';
    expect(checkDeck(i, mdeck(['a', 'b', 'c']))).toEqual(['Pegasus (Fusion Wheel) is used in slots 2 and 3.']);
  });
  it('rejects Beyblades from other generations', () => {
    const i = inv();
    built(i, 'a', 'mf', 'Metal', metal('Face', 'Dragoon'));
    built(i, 'b', 'bx', 'X', { Blade: 'B', Ratchet: 'R', Bit: 'T' });
    expect(checkDeck(i, mdeck(['a', 'b', 'a']))).toContain('b (slot 2) is not a Metal Fight Beyblade.');
  });
  it('has a deck of five for 5G', () => {
    const i = inv();
    built(i, 'a', 'mf', 'Metal', metal('Face', 'Dragoon'));
    expect(deckSlots(mdeck(['a'], 'metal-5g'), formatOf('metal-5g').size)).toHaveLength(5);
    expect(checkDeck(i, mdeck(['a'], 'metal-5g'))).toEqual(['Slot 2 is empty.', 'Slot 3 is empty.', 'Slot 4 is empty.', 'Slot 5 is empty.']);
  });
});

describe('Burst rules', () => {
  const inv = () => ({ ...sample(), parts: [], tops: [] }) as Inventory;
  const bdeck = (slots: string[], format = 'burst3') => ({ id: 'k', name: 'B', format, slots });

  it('lets Level Chips repeat but not frames', () => {
    const i = inv();
    built(i, 'a', 'bcz', 'Burst', burst('Zero', 'Valtryek', 'Frame'));
    built(i, 'b', 'bcz', 'Burst', burst('Zero', 'Achilles'));
    built(i, 'c', 'bcz', 'Burst', burst('Zero', 'Spriggan', 'Frame'));
    expect(checkDeck(i, bdeck(['a', 'b', 'c']))).toEqual(['Frame (Disc Frame) is used in slots 1 and 3.']);
    expect(checkDeck(i, bdeck(['a', 'b', 'b']))).toEqual(['b is in slots 2 and 3.']);
  });
  it('accepts Hasbro Pro Series Beyblades alongside Burst ones', () => {
    const i = inv();
    built(i, 'a', 'bcz', 'Burst', burst('Zero', 'Valtryek'));
    built(i, 'b', 'bpro', 'BurstPro', { 'Energy Layer': 'Pro Layer', 'Forge Disc': 'Pro Disc', 'Performance Tip': 'Pro Tip' });
    built(i, 'c', 'bcz', 'Burst', burst('Zero', 'Spriggan'));
    expect(checkDeck(i, bdeck(['a', 'b', 'c']))).toEqual([]);
  });
});

describe('Plastic and HMS rules (alternate deck construction)', () => {
  function legacy(sys: string, fam: string, slots: string[]): Inventory {
    const inv = sample();
    inv.parts = [];
    inv.tops = ['p', 'q', 'r'].map((t, i) => {
      const built: Record<string, string> = {};
      slots.forEach((slot) => {
        const pid = `${t}-${slot}`;
        inv.parts.push({ id: pid, name: `${slot} ${t}`, fam, slot, qty: 1 });
        built[slot] = pid;
      });
      return { id: t, name: `Bey ${i + 1}`, sys, slots: built };
    });
    return inv;
  }
  const plastic = ['Bit Chip', 'Attack Ring', 'Weight Disk', 'Spin Gear', 'Blade Base'];
  const plasticDeck = { id: 'k', name: 'Deck', format: 'plastic3', slots: ['p', 'q', 'r'] };
  const hmsDeck = { id: 'k', name: 'Deck', format: 'hms3', slots: ['p', 'q', 'r'] };

  it('lets Plastic combinations share everything but the Attack Ring and Tip', () => {
    const inv = legacy('pl', 'Plastic', plastic);
    const wd = inv.parts.filter((p) => p.slot === 'Weight Disk');
    wd.forEach((p) => (p.name = 'Same Disk'));
    inv.parts.filter((p) => p.slot === 'Spin Gear').forEach((p) => (p.name = 'Same SG'));
    expect(checkDeck(inv, plasticDeck)).toEqual([]);
  });
  it('rejects a shared Plastic Attack Ring or Blade Base', () => {
    const inv = legacy('pl', 'Plastic', plastic);
    inv.parts.filter((p) => p.slot === 'Attack Ring').forEach((p) => (p.name = 'Bound'));
    inv.parts.filter((p) => p.slot === 'Blade Base').forEach((p) => (p.name = 'Wide'));
    expect(checkDeck(inv, plasticDeck)).toEqual(['Bound (Attack Ring) is used in slots 1, 2 and 3.', 'Wide (Blade Base) is used in slots 1, 2 and 3.']);
  });
  it('rejects a shared HMS Running Core but not other parts', () => {
    const inv = legacy('hms', 'HMS', ['Bit Protector', 'Attack Ring', 'Running Core']);
    inv.parts.filter((p) => p.slot === 'Attack Ring').forEach((p) => (p.name = 'Same Ring'));
    expect(checkDeck(inv, hmsDeck)).toEqual([]);
    inv.parts.filter((p) => p.slot === 'Running Core').forEach((p) => (p.name = 'Core'));
    expect(checkDeck(inv, hmsDeck)).toEqual(['Core (Running Core) is used in slots 1, 2 and 3.']);
  });
  it('rejects Beyblades from other generations', () => {
    expect(checkDeck(collection(), { ...plasticDeck, slots: ['a', 'b', 'c'] }).some((m) => m.includes('is not a Plastic Beyblade'))).toBe(true);
  });
  it('offers counter battles but not 5G', () => {
    expect(formatOf('plastic-counter').partial).toBe(true);
    expect(formatOf('hms-5g').id).toBe('wbo3');
  });
});

describe('deckSlots', () => {
  it('always gives one entry per slot, whatever the file holds', () => {
    expect(deckSlots({ id: 'x', name: 'x' })).toEqual(['', '', '']);
    expect(deckSlots({ id: 'x', name: 'x', slots: ['a', 5, null, 'd'] })).toEqual(['a', '', '']);
    expect(formatOf('nonsense').size).toBe(3);
  });
});

describe('deck changes', () => {
  it('saves and deletes a deck, and keeps unknown fields', () => {
    const inv = collection();
    const saved = saveDeck(inv, { name: ' Main ', format: 'wbo3', slots: ['a', 'b'] }, id);
    expect(saved.ok && saved.inventory.decks[0]).toMatchObject({ name: 'Main', format: 'wbo3', slots: ['a', 'b', ''] });
    if (!saved.ok) return;
    saved.inventory.decks[0]!.note = 'keep';
    const again = saveDeck(saved.inventory, { id: saved.inventory.decks[0]!.id, name: 'Main', format: 'wbo3', slots: ['a', 'b', 'c'] }, id);
    expect(again.ok && again.inventory.decks[0]).toMatchObject({ note: 'keep', slots: ['a', 'b', 'c'] });
    const gone = deleteDeck(saved.inventory, saved.inventory.decks[0]!.id);
    expect(gone.ok && gone.inventory.decks).toEqual([]);
  });
  it('needs a name and real Beyblades', () => {
    expect(saveDeck(collection(), { name: ' ', format: 'wbo3', slots: [] }, id).ok).toBe(false);
    expect(saveDeck(collection(), { name: 'x', format: 'wbo3', slots: ['nope'] }, id).ok).toBe(false);
  });
  it('lets a deck keep a Beyblade that has since gone', () => {
    const inv = collection();
    inv.decks.push(deck(['gone', '', '']));
    expect(saveDeck(inv, { id: 'k', name: 'Renamed', format: 'wbo3', slots: ['gone', 'a', ''] }, id).ok).toBe(true);
  });
  it('empties the slot when a Beyblade is deleted', () => {
    const inv = collection();
    inv.decks.push(deck(['a', 'b', 'c']));
    const r = deleteTop(inv, 'b');
    expect(r.ok && r.inventory.decks[0]!.slots).toEqual(['a', '', 'c']);
    expect(r.ok && r.inventory.tops.map((t) => t.id)).toEqual(['a', 'c']);
  });
  it('searches by deck or Beyblade name', () => {
    const inv = collection();
    inv.decks.push(deck(['a', 'b', 'c']));
    expect(filterDecks(inv, { query: 'gamma', family: '' })).toHaveLength(1);
    expect(filterDecks(inv, { query: 'zzz', family: '' })).toHaveLength(0);
  });
});

describe('decks in files, backups and saves', () => {
  it('loads files without decks and drops bad entries', () => {
    const base = { parts: [], tops: [], gear: [], systems: [] };
    expect(parseInventory(base)!.decks).toEqual([]);
    expect(parseInventory({ ...base, decks: [{ id: 'k', name: 'Ok', extra: 1 }, { name: 'no id' }, 5] })!.decks)
      .toEqual([{ id: 'k', name: 'Ok', extra: 1 }]);
  });
  it('restores decks from a backup', () => {
    const inv = collection();
    inv.decks.push(deck(['a', 'b', 'c']));
    const merged = mergeBackup({ ...collection() }, parseBackup(toBackup(inv))!);
    expect(merged.inventory.decks).toHaveLength(1);
  });
  it('sends a deck as a changed record', () => {
    const before = collection();
    const after = structuredClone(before);
    after.decks.push(deck(['a', 'b', 'c']));
    const changes = diffInventory(before, after);
    expect(changes).toEqual({ decks: { put: after.decks, remove: [] } });
    expect(applyChanges(before, changes)).toEqual(after);
  });
  it('refuses to delete a Beyblade that someone just put in a deck', () => {
    const base = collection();
    const mine = diffInventory(base, { ...base, tops: base.tops.filter((t) => t.id !== 'c') });
    const latest = structuredClone(base);
    latest.decks.push(deck(['a', 'b', 'c']));
    expect(mergeChanges(base, latest, mine)).toBeNull();
    expect(mergeChanges(base, base, mine)).not.toBeNull();
  });
});
