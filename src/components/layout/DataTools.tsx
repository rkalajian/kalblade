import { useRef, type ChangeEvent } from 'react';
import { downloadText } from '../../client/download';
import { mergeBackup, parseBackup, toBackup } from '../../domain/backup';
import { toCsv } from '../../domain/csv';
import type { Inventory } from '../../domain/schema';
import type { Commit } from '../../hooks/useInventory';
import { Button } from '../ui/Button';

type Props = { inventory: Inventory; disabled: boolean; onCommit: Commit; onNotice: (notice: string) => void };

/** CSV export, backup and restore. Backups work independently of GitHub. */
export function DataTools({ inventory, disabled, onCommit, onNotice }: Props) {
  const input = useRef<HTMLInputElement>(null);

  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const backup = parseBackup(await file.text());
    if (!backup) return onNotice('That file is not a backup from this page.');
    let count = 0;
    const error = await onCommit((current) => {
      const merged = mergeBackup(current, backup);
      count = merged.count;
      return { ok: true, inventory: merged.inventory };
    }, 'Restore backup');
    onNotice(error || `Restored ${count} records. Records not in the backup were left as they were.`);
  }

  return (
    <>
      <Button disabled={disabled} onClick={() => downloadText('beyblade-inventory.csv', toCsv(inventory), 'text/csv')}>
        Download CSV
      </Button>
      <Button disabled={disabled} onClick={() => downloadText('beyblade-backup.json', toBackup(inventory), 'application/json')}>
        Download backup
      </Button>
      <Button disabled={disabled} onClick={() => input.current?.click()}>Restore backup</Button>
      <input ref={input} type="file" accept=".json,application/json" hidden data-testid="restore-file" onChange={restore} />
    </>
  );
}
