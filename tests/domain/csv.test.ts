import { describe, expect, it } from 'vitest';
import { toCsv } from '../../src/domain/csv';
import { sample } from '../fixtures/inventory';

describe('toCsv', () => {
  it('writes the original header and CRLF rows', () => {
    const rows = toCsv(sample()).split('\r\n');
    expect(rows[0]).toBe('"Record","Name","Generation","Type or system","Quantity","Spare","Brand","Condition","Paid each","Value each","Parts","Notes","Owner","Acquired","Bought from","Loaned to"');
    expect(rows).toHaveLength(6);
    expect(rows[1]).toContain('"Blade: Dran Sword; Ratchet: 3-60; Bit: built in"');
  });
  it('writes structured notes as their content', () => {
    const inv = sample();
    inv.parts[0]!.notes = { from: 'Sam' } as unknown as string;
    expect(toCsv(inv)).toContain('"{""from"":""Sam""}"');
  });
  it('defuses formulas and doubles quotes', () => {
    const inv = sample();
    inv.parts[0]!.name = '=1+1';
    inv.parts[0]!.notes = 'say "hi"';
    expect(toCsv(inv)).toContain(`"'=1+1"`);
    expect(toCsv(inv)).toContain('"say ""hi"""');
  });
});
