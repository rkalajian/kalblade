import { checkDeck, deckSlots, formatOf } from '../../domain/decks';
import type { Deck, Inventory } from '../../domain/schema';
import { filterDecks, type Filter } from '../../domain/search';
import { Card, EditFooter, PartStack } from '../ui/Card';
import { CardGrid } from '../ui/CardGrid';

type Props = { inventory: Inventory; filter: Filter; onEdit: (deck: Deck) => void };

export function DeckList({ inventory, filter, onEdit }: Props) {
  return (
    <CardGrid
      total={inventory.decks.length}
      empty="No decks yet. Choose Add deck and pick built Beyblades. You will see right away whether the deck is tournament legal."
    >
      {filterDecks(inventory, filter).map((deck) => {
        const issues = checkDeck(inventory, deck);
        const rows = deckSlots(deck).map((id, i) => ({
          slot: `Slot ${i + 1}`,
          detail: inventory.tops.find((t) => t.id === id)?.name ?? '—',
        }));
        return (
          <Card
            key={deck.id}
            title={deck.name}
            meta={[formatOf(deck.format).name]}
            footer={<EditFooter label={issues.length ? 'Not legal yet' : 'Tournament legal'} name={deck.name} onEdit={() => onEdit(deck)} />}
          >
            <PartStack rows={rows} />
            {issues.length > 0 && (
              <ul className="list-disc pl-5 text-sm font-semibold text-accent">
                {issues.map((issue) => <li key={issue}>{issue}</li>)}
              </ul>
            )}
          </Card>
        );
      })}
    </CardGrid>
  );
}
