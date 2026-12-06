// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../src/client/api';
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

async function open() {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'First' });
  return user;
}
const saved = () => applyChanges(file, vi.mocked(api.save).mock.calls.at(-1)![1].changes);

describe('people', () => {
  it('adds a person on the People tab', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'People' }));
    await user.click(screen.getByRole('button', { name: 'Add person' }));
    await user.type(screen.getByLabelText('Name'), 'Sam');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(saved().people).toMatchObject([{ name: 'Sam' }]);
    expect(await screen.findByRole('heading', { name: 'Sam' })).toBeTruthy();
  });

  it('offers no owner filter until someone is added', async () => {
    await open();
    expect(screen.queryByLabelText('Owner')).toBeNull();
  });

  it('assigns an owner, shows it, and filters by it', async () => {
    file.people = [{ id: 'sam', name: 'Sam' }];
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Edit First' }));
    await user.selectOptions(within(screen.getByRole('dialog')).getByLabelText('Owner'), 'sam');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(saved().tops[0]!.ownerId).toBe('sam');
    expect(await screen.findByText(/Owner: Sam/)).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Owner'), 'sam');
    expect(screen.queryByRole('heading', { name: 'Second' })).toBeNull();
  });

  it('starts a new item with the person being viewed', async () => {
    file.people = [{ id: 'sam', name: 'Sam' }];
    const user = await open();
    await user.selectOptions(screen.getByLabelText('Owner'), 'sam');
    await user.click(screen.getByRole('button', { name: 'Parts' }));
    await user.click(screen.getByRole('button', { name: 'Add part' }));
    await user.type(screen.getByLabelText('Name'), 'Point');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(saved().parts.at(-1)!.ownerId).toBe('sam');
  });
});
