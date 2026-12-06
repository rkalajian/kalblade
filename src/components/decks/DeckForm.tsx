import { checkDeck, deckSlots, FORMATS, formatOf, topsFor } from '../../domain/decks';
import { createId, deleteDeck, saveDeck } from '../../domain/mutations';
import type { Deck } from '../../domain/schema';
import { findSystem } from '../../domain/systems';
import { Options } from '../forms/Options';
import { RecordForm, type FormProps } from '../forms/RecordForm';
import { useDraft } from '../forms/useDraft';
import { Field, FieldGrid, Hint } from '../ui/Field';

export function DeckForm({ inventory, record, onSubmit, onClose }: FormProps<Deck>) {
  const { draft, setDraft, bind } = useDraft(() => ({
    name: record?.name ?? '',
    format: formatOf(record?.format).id as string,
    slots: record ? deckSlots(record) : deckSlots({ id: '', name: '' }),
  }));
  const format = formatOf(draft.format);
  const slots = deckSlots({ id: '', name: '', slots: draft.slots }, format.size);
  const issues = checkDeck(inventory, { id: record?.id ?? '', name: draft.name, format: draft.format, slots });

  // Only Beyblades that can be in this format. One already chosen stays listed so it can be seen and changed.
  const choicesFor = (current: string): [string, string][] => [
    ['', 'Empty'],
    ...inventory.tops
      .filter((t) => t.id === current || topsFor(inventory, draft.format).some((f) => f.id === t.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((t): [string, string] => [t.id, `${t.name} (${findSystem(inventory, t.sys)?.name ?? 'missing system'})`]),
  ];

  return (
    <RecordForm
      title={record ? 'Edit deck' : 'Add deck'}
      name={draft.name}
      onSubmit={onSubmit}
      onClose={onClose}
      onSave={(inv) => saveDeck(inv, { id: record?.id, name: draft.name, format: draft.format, slots }, createId)}
      onDelete={record && ((inv) => deleteDeck(inv, record.id))}
    >
      <Hint>
        Deleting a deck does not touch your Beyblades. The check follows the WBO rules for the format&rsquo;s generation:
        complete Beyblades, and no part used twice in the deck, apart from the parts the rulebook lets repeat. Parts count as the
        same when they share a name, so give re-releases the same name. Your event may differ: read the{' '}
        <a className="underline" href="https://worldbeyblade.org/resources/" target="_blank" rel="noopener noreferrer"
          aria-label="WBO system rulebooks (opens in a new tab)">
          WBO system rulebooks
        </a>.
      </Hint>
      <FieldGrid>
        <Field label="Name" wide><input required {...bind('name')} /></Field>
        <Field label="Format">
          <select {...bind('format')}>
            <Options options={FORMATS.map((f): [string, string] => [f.id, f.name])} current={draft.format} />
          </select>
        </Field>
      </FieldGrid>
      <h3 className="text-lg font-bold">Beyblades</h3>
      <FieldGrid>
        {slots.map((id, i) => (
          <Field key={i} label={`Slot ${i + 1}`}>
            <select
              value={id}
              onChange={(e) => setDraft((d) => ({ ...d, slots: slots.map((s, j) => (j === i ? e.target.value : s)) }))}
            >
              <Options options={choicesFor(id)} current={id} />
            </select>
          </Field>
        ))}
      </FieldGrid>
      <div role="status" className="my-3 rounded-md border border-line bg-panel p-3">
        {issues.length === 0 ? (
          <p className="font-semibold">Tournament legal.</p>
        ) : (
          <>
            <p className="font-semibold">Not legal yet:</p>
            <ul className="list-disc pl-5 text-accent">
              {issues.map((issue) => <li key={issue}>{issue}</li>)}
            </ul>
          </>
        )}
      </div>
    </RecordForm>
  );
}
