import type { Inventory } from './schema';
import { spareCount } from './math';
import { personName } from './people';
import { familyName, findSystem } from './systems';
import { toText } from './text';

const HEADER = ['Record', 'Name', 'Generation', 'Type or system', 'Quantity', 'Spare', 'Brand',
  'Condition', 'Paid each', 'Value each', 'Parts', 'Notes', 'Owner', 'Acquired', 'Bought from', 'Loaned to'];

/** Quotes a cell, and prefixes anything a spreadsheet would treat as a formula. */
function cell(value: unknown): string {
  let text = toText(value);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(inv: Inventory): string {
  const partName = (id: string) => inv.parts.find((p) => p.id === id)?.name ?? 'built in';
  const tops = inv.tops.map((t) => {
    const system = findSystem(inv, t.sys);
    const parts = Object.entries(t.slots).map(([slot, id]) => `${slot}: ${partName(id)}`).join('; ');
    return ['Beyblade (built from Parts rows)', t.name, familyName(system?.fam), system?.name, 1, '',
      t.brand, t.condition, t.paid, t.value, parts, t.notes, personName(inv, t.ownerId), t.acquired, t.source, t.loanedTo];
  });
  const parts = inv.parts.map((p) => ['Part', p.name, familyName(p.fam), p.slot, p.qty, spareCount(inv, p),
    p.brand, p.condition, p.paid, p.value, '', p.notes, personName(inv, p.ownerId), p.acquired, p.source, p.loanedTo]);
  const gear = inv.gear.map((g) => [g.kind, g.name, familyName(g.fam), g.cat, g.qty, '',
    g.brand, g.condition, g.paid, g.value, '', g.notes, personName(inv, g.ownerId), g.acquired, g.source, g.loanedTo]);
  return [HEADER, ...tops, ...parts, ...gear].map((row) => row.map(cell).join(',')).join('\r\n');
}
