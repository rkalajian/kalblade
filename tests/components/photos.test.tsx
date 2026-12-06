// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../../src/client/api';
import * as image from '../../src/client/image';
import App from '../../src/components/App';
import { applyChanges } from '../../src/domain/changes';
import type { Inventory } from '../../src/domain/schema';
import { sample } from '../fixtures/inventory';

// jsdom does not implement modal dialogs or object URLs.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
URL.createObjectURL = () => 'blob:preview';
URL.revokeObjectURL = () => {};

let file: Inventory;
const order: string[] = [];
beforeEach(() => {
  file = sample();
  order.length = 0;
  localStorage.setItem('bey-repo', 'me/inv');
  vi.spyOn(api, 'me').mockResolvedValue({ login: 'me', installUrl: 'https://github.com/apps/x/installations/new' });
  vi.spyOn(api, 'repos').mockResolvedValue([{ name: 'me/inv' }]);
  vi.spyOn(api, 'load').mockImplementation(async () => ({ data: file, sha: 'a' }));
  vi.spyOn(api, 'save').mockImplementation(async () => { order.push('save'); return { sha: 'b' }; });
  vi.spyOn(api, 'uploadPhoto').mockImplementation(async () => { order.push('upload'); });
  vi.spyOn(api, 'deletePhoto').mockImplementation(async () => { order.push('delete'); });
  vi.spyOn(image, 'shrinkPhoto').mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function edit(name: string) {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'First' });
  await user.click(screen.getByRole('button', { name: `Edit ${name}` }));
  return { user, dialog: within(screen.getByRole('dialog')) };
}
const saved = () => applyChanges(file, vi.mocked(api.save).mock.calls.at(-1)![1].changes);
const picture = () => new File(['x'], 'p.png', { type: 'image/png' });

describe('photos', () => {
  it('uploads before saving, then shows the photo with its description', async () => {
    const { user, dialog } = await edit('First');
    await user.upload(dialog.getByLabelText('Add photos'), picture());
    await user.type(await dialog.findByLabelText('Description of photo 1'), 'Front');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    const img = await screen.findByRole('img', { name: 'Front' });
    const [photo] = saved().tops[0]!.photos as { id: string; alt: string }[];
    expect(order).toEqual(['upload', 'save']);
    expect(img.getAttribute('src')).toBe(`/api/photo?repo=me%2Finv&id=${photo!.id}`);
  });
  it('does not save a record whose photo failed to upload', async () => {
    vi.mocked(api.uploadPhoto).mockRejectedValue(new ApiError(502, 'GitHub returned 500.'));
    const { user, dialog } = await edit('First');
    await user.upload(dialog.getByLabelText('Add photos'), picture());
    await dialog.findByLabelText('Description of photo 1');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect((await dialog.findByRole('alert')).textContent).toBe('Not saved. Photo upload failed: GitHub returned 500.');
    expect(api.save).not.toHaveBeenCalled();
  });
  it('deletes a removed photo only after the record is saved', async () => {
    file.tops[0]!.photos = [{ id: 'old' }];
    const { user, dialog } = await edit('First');
    await user.click(dialog.getByRole('button', { name: 'Remove photo 1' }));
    expect(api.deletePhoto).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await screen.findByText('Saved to me/inv.');
    expect(order).toEqual(['save', 'delete']);
    expect(vi.mocked(api.deletePhoto).mock.calls[0]).toEqual(['me/inv', 'old']);
  });
  it('deletes a record’s photos with it, but not one another record shares', async () => {
    file.tops[0]!.photos = [{ id: 'mine' }, { id: 'shared' }];
    file.tops[1]!.photos = [{ id: 'shared' }];
    const { user, dialog } = await edit('First');
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    await user.click(dialog.getByRole('button', { name: 'Confirm delete' }));
    await screen.findByText('Saved to me/inv.');
    expect(vi.mocked(api.deletePhoto).mock.calls.map((c) => c[1])).toEqual(['mine']);
  });
  it('stops at four photos', async () => {
    file.tops[0]!.photos = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const { user, dialog } = await edit('First');
    await user.upload(dialog.getByLabelText('Add photos'), [picture(), picture()]);
    await dialog.findByLabelText('Description of photo 4');
    expect(dialog.queryByLabelText('Description of photo 5')).toBeNull();
    expect(dialog.getByLabelText<HTMLInputElement>('Add photos').disabled).toBe(true);
    expect(dialog.getByText('Only 4 photos per item. The rest were left out.')).toBeTruthy();
  });
});
