import { useState, type SyntheticEvent, type ReactNode } from 'react';
import type { Result } from '../../domain/mutations';
import type { Inventory } from '../../domain/schema';
import type { Commit } from '../../hooks/useInventory';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

type Change = (inventory: Inventory) => Result;

export type FormProps<T> = {
  inventory: Inventory;
  record?: T;
  defaultFamily: string;
  /** Person id given to new records, or empty. */
  defaultOwner: string;
  onSubmit: Commit;
  onClose: () => void;
};

type Props = {
  title: string;
  /** Used in the commit message. */
  name: string;
  /** Null when there is nothing that may be saved. */
  onSave: Change | null;
  onDelete?: Change;
  onSubmit: Commit;
  onClose: () => void;
  children: ReactNode;
};

/** Shared dialog behavior: saving state, error display and two-step delete. */
export function RecordForm({ title, name, onSave, onDelete, onSubmit, onClose, children }: Props) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState(false);

  async function run(change: Change, verb: 'Save' | 'Delete') {
    if (busy) return;
    setBusy(true);
    setError('');
    const message = await onSubmit(change, `${verb}: ${name.trim() || 'item'}`);
    setBusy(false);
    if (message) setError(message);
    else onClose();
  }

  function submit(event: SyntheticEvent) {
    event.preventDefault();
    if (onSave) void run(onSave, 'Save');
    else onClose();
  }

  // Closing mid-save would hide a refusal, so wait for the answer.
  const close = () => {
    if (!busy) onClose();
  };

  return (
    <Dialog title={title} onClose={close}>
      <form onSubmit={submit}>
        {children}
        <p role="alert" className="my-2 font-semibold text-danger empty:hidden">{error}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {onDelete && (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={busy}
              onClick={() => (armed ? void run(onDelete, 'Delete') : setArmed(true))}
            >
              {armed ? 'Confirm delete' : 'Delete'}
            </Button>
          )}
          <Button onClick={close} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
