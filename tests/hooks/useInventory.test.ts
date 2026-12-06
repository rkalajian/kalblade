// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../../src/client/api';
import { savePart, type Result } from '../../src/domain/mutations';
import type { Inventory } from '../../src/domain/schema';
import { useInventory } from '../../src/hooks/useInventory';
import { sample } from '../fixtures/inventory';

const partNamed = (name: string, id: string) => (inv: Inventory): Result => savePart(inv, {
  name, fam: 'X', slot: 'Bit', color: '', qty: 1, brand: '', condition: '', paid: null, value: null, notes: '', ownerId: '',
}, () => id);
const addPart = partNamed('New', 'new');

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}

const load = vi.spyOn(api, 'load');
const save = vi.spyOn(api, 'save');
beforeEach(() => {
  load.mockReset().mockResolvedValue({ data: sample(), sha: 'a' });
  save.mockReset().mockResolvedValue({ sha: 'b' });
});
afterEach(cleanup);

async function ready(onUnauthorized = vi.fn()) {
  const hook = renderHook(({ repo }) => useInventory(repo, onUnauthorized), { initialProps: { repo: 'me/a' } });
  await waitFor(() => expect(hook.result.current.state).toBe('ready'));
  return hook;
}
const ids = (inv: Inventory) => inv.parts.map((p) => p.id);

describe('useInventory', () => {
  it('shows a change before the save finishes and tracks the file version', async () => {
    const pending = deferred<{ sha: string }>();
    save.mockReturnValueOnce(pending.promise);
    const { result } = await ready();
    let done!: Promise<string>;
    act(() => { done = result.current.commit(addPart, 'Save: New'); });
    expect(ids(result.current.inventory)).toContain('new');
    expect(result.current.saving).toBe(true);
    await act(async () => { pending.resolve({ sha: 'b' }); expect(await done).toBe(''); });
    await act(() => result.current.commit(partNamed('Other', 'other'), 'again'));
    expect(save.mock.calls.map(([, body]) => body.sha)).toEqual(['a', 'b']);
  });

  it('sends only the changed records', async () => {
    const { result } = await ready();
    await act(() => result.current.commit(addPart, 'Save: New'));
    expect(save.mock.calls[0]![1].changes).toEqual({
      parts: { put: [expect.objectContaining({ id: 'new', name: 'New' })], remove: [] },
    });
  });

  it('does not save a change that changes nothing', async () => {
    const { result } = await ready();
    await act(() => result.current.commit((inv) => ({ ok: true, inventory: inv }), 'same'));
    expect(save).not.toHaveBeenCalled();
  });

  it('shows the merged copy when the server merged in other edits', async () => {
    const theirs = sample();
    theirs.gear.push({ id: 'g2', name: 'Their stadium', kind: 'stadium', qty: 1 });
    save.mockResolvedValueOnce({ sha: 'c', data: { ...theirs, parts: [...theirs.parts, { id: 'new', name: 'New', fam: 'X', slot: 'Bit', qty: 1 }] } });
    const { result } = await ready();
    await act(() => result.current.commit(addPart, 'Save: New'));
    expect(result.current.inventory.gear.map((g) => g.id)).toEqual(['g1', 'g2']);
    await act(() => result.current.commit(partNamed('Other', 'other'), 'again'));
    expect(save.mock.calls[1]![1].sha).toBe('c');
  });

  it('rolls back when the save is refused', async () => {
    save.mockRejectedValueOnce(new ApiError(500, 'Boom'));
    const { result } = await ready();
    await act(async () => expect(await result.current.commit(addPart, 'm')).toBe('Not saved. Boom'));
    expect(result.current.inventory).toEqual(sample());
  });

  it('reloads after a conflict', async () => {
    save.mockRejectedValueOnce(new ApiError(409, 'changed'));
    const { result } = await ready();
    await act(async () => expect(await result.current.commit(addPart, 'm')).toBe(
      'The file changed on GitHub, so this was not saved. The latest copy is loaded. Close this and make the change again.'));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('reports an expired session without claiming success', async () => {
    save.mockRejectedValueOnce(new ApiError(401, 'Sign in again.'));
    const onUnauthorized = vi.fn();
    const { result } = await ready(onUnauthorized);
    await act(async () => expect(await result.current.commit(addPart, 'm')).toBe('Not saved. Sign in again.'));
    expect(onUnauthorized).toHaveBeenCalled();
  });

  it('allows one save at a time', async () => {
    const pending = deferred<{ sha: string }>();
    save.mockReturnValueOnce(pending.promise);
    const { result } = await ready();
    let first!: Promise<string>;
    let second!: Promise<string>;
    act(() => { first = result.current.commit(addPart, '1'); second = result.current.commit(addPart, '2'); });
    expect(await second).toBe('Wait for the inventory to finish loading or saving.');
    await act(async () => { pending.resolve({ sha: 'b' }); await first; });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('ignores a load that finishes after the repository changed', async () => {
    const slow = deferred<{ data: unknown; sha: string }>();
    load.mockReturnValueOnce(slow.promise);
    const other = sample();
    other.parts = [];
    load.mockResolvedValueOnce({ data: other, sha: 'z' });
    const { result, rerender } = renderHook(({ repo }) => useInventory(repo, vi.fn()), { initialProps: { repo: 'me/a' } });
    rerender({ repo: 'me/b' });
    await waitFor(() => expect(result.current.state).toBe('ready'));
    await act(async () => slow.resolve({ data: sample(), sha: 'a' }));
    expect(result.current.inventory.parts).toEqual([]);
  });

  it('never writes over an unreadable file', async () => {
    load.mockResolvedValue({ data: false, sha: 's' });
    const { result } = renderHook(() => useInventory('me/a', vi.fn()));
    await waitFor(() => expect(result.current.state).toBe('blocked'));
    expect(result.current.message).toContain('is not readable by this app. Nothing will be written.');
    await act(async () => { await result.current.commit(addPart, 'm'); });
    expect(save).not.toHaveBeenCalled();
  });

  it('starts a new file', async () => {
    load.mockResolvedValue({ data: null, sha: null });
    const { result } = await ready();
    expect(result.current.message).toBe('No inventory file yet. It is created when you first save.');
  });
});
