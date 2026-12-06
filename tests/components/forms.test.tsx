// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../../src/client/api';
import * as download from '../../src/client/download';
import App from '../../src/components/App';
import { applyChanges } from '../../src/domain/changes';
import type { Inventory } from '../../src/domain/schema';
import { sample } from '../fixtures/inventory';

// jsdom does not implement modal dialogs.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };

let file: Inventory;
beforeEach(() => {
  file = sample();
  localStorage.setItem('bey-repo', 'me/inv');
  vi.spyOn(api, 'me').mockResolvedValue({ login: 'me', installUrl: 'https://github.com/apps/x/installations/new' });
  vi.spyOn(api, 'repos').mockResolvedValue([{ name: 'me/inv' }]);
  vi.spyOn(api, 'load').mockImplementation(async () => ({ data: file, sha: 'a' }));
  vi.spyOn(api, 'save').mockResolvedValue({ sha: 'b' });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function open(tab?: string) {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'First' });
  if (tab) await user.click(screen.getByRole('button', { name: tab }));
  return user;
}
type User = ReturnType<typeof userEvent.setup>;
/** The last save: its message, the changes sent, and the file as it would be after them. */
const saved = () => {
  const body = vi.mocked(api.save).mock.calls.at(-1)![1];
  return { ...body, data: applyChanges(file, body.changes) };
};
const click = (user: User, name: string) => user.click(screen.getByRole('button', { name }));

describe('editing', () => {
  it('adds a part and confirms the save', async () => {
    const user = await open('Parts');
    await click(user, 'Add part');
    await user.type(screen.getByLabelText('Name'), 'Point');
    await click(user, 'Save');
    expect(await screen.findByText('Saved to me/inv.')).toBeTruthy();
    expect(saved().message).toBe('Save: Point');
    expect(saved().data.parts.at(-1)).toMatchObject({ name: 'Point', fam: 'X', qty: 1, condition: 'Used' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks before deleting', async () => {
    const user = await open('Stadiums');
    await click(user, 'Edit Bowl');
    await click(user, 'Delete');
    expect(api.save).not.toHaveBeenCalled();
    await click(user, 'Confirm delete');
    expect(saved().message).toBe('Delete: Bowl');
    expect(saved().data.gear).toEqual([]);
  });

  it('keeps the form open with typed values when a save is refused', async () => {
    vi.mocked(api.save).mockRejectedValueOnce(new ApiError(500, 'Boom'));
    const user = await open('Parts');
    await click(user, 'Add part');
    await user.type(screen.getByLabelText('Name'), 'Point');
    await click(user, 'Save');
    expect((await screen.findByRole('alert')).textContent).toBe('Not saved. Boom');
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Point');
  });

  it('locks generation and type for a part in use', async () => {
    const user = await open('Parts');
    await click(user, 'Edit Dran Sword');
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('This part is in a Beyblade, so its generation and type are locked.');
    expect(screen.getByLabelText<HTMLSelectElement>('Part type').disabled).toBe(true);
    expect(dialog.querySelector('select')!.disabled).toBe(true);
  });

  it('builds a Beyblade with a typed part', async () => {
    const user = await open();
    await click(user, 'Add Beyblade');
    await user.type(screen.getByLabelText('Name'), 'Third');
    await user.selectOptions(screen.getByLabelText('Blade'), '__new');
    await user.type(screen.getByLabelText('Name of new Blade'), 'Wizard Rod');
    await click(user, 'Save');
    expect(saved().data.parts.at(-1)).toMatchObject({ name: 'Wizard Rod', slot: 'Blade' });
    expect(saved().data.tops.at(-1)).toMatchObject({ name: 'Third', sys: 'bx' });
  });

  it('keeps chosen parts when a Beyblade is edited', async () => {
    const user = await open();
    await click(user, 'Edit First');
    await click(user, 'Save');
    expect(saved().data.tops[0]!.slots).toEqual({ Blade: 'p1', Ratchet: 'p2', Bit: '__na' });
  });

  it('keeps everything when a Beyblade with a missing system is saved', async () => {
    file.tops.push({ id: 'x', name: 'Orphan', sys: 'gone', slots: { Blade: 'nope' } });
    const user = await open();
    await click(user, 'Edit Orphan');
    expect(screen.getByLabelText<HTMLSelectElement>('System').value).toBe('gone');
    expect(screen.getByRole('dialog').textContent).toContain('This Beyblade’s system no longer exists.');
    await click(user, 'Save');
    expect(saved().data.tops.at(-1)).toMatchObject({ sys: 'gone', slots: { Blade: 'nope' } });
  });

  it('keeps a missing part when its Beyblade is saved', async () => {
    file.tops.push({ id: 'x', name: 'Holey', sys: 'bx', slots: { Blade: 'nope' } });
    const user = await open();
    await click(user, 'Edit Holey');
    expect(screen.getByLabelText<HTMLSelectElement>('Blade').value).toBe('nope');
    await click(user, 'Save');
    expect(saved().data.tops.at(-1)!.slots).toEqual({ Blade: 'nope' });
  });

  it('shows and keeps notes that are not text', async () => {
    file.parts[0]!.notes = { from: 'Sam' } as unknown as string;
    const user = await open('Parts');
    expect(screen.getByText('{"from":"Sam"}')).toBeTruthy();
    await click(user, 'Edit Dran Sword');
    await click(user, 'Save');
    expect(saved().data.parts[0]!.notes).toBe('{"from":"Sam"}');
  });

  it('adds a custom system', async () => {
    const user = await open('Systems');
    await click(user, 'Add system');
    await user.type(screen.getByLabelText('System name'), 'Mine');
    await user.type(screen.getByLabelText('Generation', { selector: 'input' }), 'X');
    await user.type(screen.getByLabelText(/Part types/), 'A\nB?');
    await click(user, 'Save');
    expect(saved().data.systems[0]).toMatchObject({ name: 'Mine', slots: [{ n: 'A', opt: false }, { n: 'B', opt: true }] });
  });
});

describe('data tools', () => {
  const pick = (user: User, text: string) =>
    user.upload(screen.getByTestId('restore-file'), new File([text], 'b.json', { type: 'application/json' }));

  it('rejects a file that is not a backup', async () => {
    const user = await open();
    await pick(user, 'nope');
    expect(await screen.findByText('That file is not a backup from this page.')).toBeTruthy();
    expect(api.save).not.toHaveBeenCalled();
  });
  it('reports a file that cannot be read', async () => {
    const user = await open();
    vi.spyOn(Blob.prototype, 'text').mockRejectedValue(new Error('gone'));
    await pick(user, '{}');
    expect(await screen.findByText('That file is not a backup from this page.')).toBeTruthy();
    expect(api.save).not.toHaveBeenCalled();
  });
  it('restores a backup', async () => {
    const user = await open();
    await pick(user, JSON.stringify({ parts: [], tops: [], systems: [], gear: [{ id: 'g9', name: 'N', qty: 1 }] }));
    expect(await screen.findByText('Restored 1 records. Records not in the backup were left as they were.')).toBeTruthy();
    expect(saved().message).toBe('Restore backup');
  });
  it('downloads CSV and backup', async () => {
    const spy = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
    const user = await open();
    await click(user, 'Download CSV');
    await click(user, 'Download backup');
    expect(spy.mock.calls.map(([name]) => name)).toEqual(['beyblade-inventory.csv', 'beyblade-backup.json']);
  });
});

describe('lists and tools', () => {
  it('sorts by value', async () => {
    const user = await open();
    const names = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(names()).toEqual(['First', 'Second']);
    await user.selectOptions(screen.getByLabelText('Sort'), 'value-desc');
    expect(names()).toEqual(['Second', 'First']);
  });

  it('has no sort on the Systems tab', async () => {
    await open('Systems');
    expect(screen.queryByLabelText('Sort')).toBeNull();
  });

  it('shows where the value sits', async () => {
    const user = await open();
    await user.click(screen.getByText('Value breakdown'));
    expect(screen.getByRole('heading', { name: 'By generation' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Most valuable' })).toBeTruthy();
  });

  it('adds many parts at once', async () => {
    const user = await open('Parts');
    await click(user, 'Add many parts');
    await user.type(screen.getByLabelText('Names, one per line'), 'Alpha{Enter}Beta');
    await click(user, 'Save');
    expect(await screen.findByText('Saved to me/inv.')).toBeTruthy();
    expect(saved().data.parts.slice(2).map((p) => p.name)).toEqual(['Alpha', 'Beta']);
  });

  it('saves who it was bought from and who has it', async () => {
    const user = await open('Stadiums');
    await click(user, 'Edit Bowl');
    await user.type(screen.getByLabelText('Bought from'), 'Shop');
    await user.type(screen.getByLabelText('Loaned to'), 'Alex');
    await click(user, 'Save');
    expect(await screen.findByText('Saved to me/inv.')).toBeTruthy();
    expect(saved().data.gear[0]).toMatchObject({ source: 'Shop', loanedTo: 'Alex' });
    expect(await screen.findByText(/Loaned to Alex/)).toBeTruthy();
  });
});

describe('decks', () => {
  it("lists only Beyblades from the format's generation", async () => {
    file.tops.push({ id: 'old', name: 'Old Metal', sys: 'mf', slots: {} });
    const user = await open('Decks');
    await click(user, 'Add deck');
    const slot = () => within(screen.getByLabelText('Slot 1')).getAllByRole('option').map((o) => o.textContent);
    expect(slot()).toEqual(['Empty', expect.stringContaining('First'), expect.stringContaining('Second')]);
    await user.selectOptions(screen.getByLabelText('Format'), 'metal3');
    expect(slot()).toEqual(['Empty', expect.stringContaining('Old Metal')]);
  });

  it('builds a deck and shows whether it is legal', async () => {
    const user = await open('Decks');
    await click(user, 'Add deck');
    await user.type(screen.getByLabelText('Name'), 'Main');
    expect(screen.getByText('Not legal yet:')).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Slot 1'), 't1');
    expect(screen.getByText('Slot 2 is empty.')).toBeTruthy();
    await click(user, 'Save');
    expect(await screen.findByText('Saved to me/inv.')).toBeTruthy();
    expect(saved().data.decks[0]).toMatchObject({ name: 'Main', format: 'wbo3', slots: ['t1', '', ''] });
    expect(await screen.findByRole('heading', { name: 'Main' })).toBeTruthy();
    expect(screen.getByText('Not legal yet')).toBeTruthy();
  });
});
