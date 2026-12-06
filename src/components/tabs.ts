export const TABS = [
  { id: 'tops', label: 'Beyblades', add: 'Add Beyblade' },
  { id: 'decks', label: 'Decks', add: 'Add deck' },
  { id: 'parts', label: 'Parts', add: 'Add part' },
  { id: 'stadium', label: 'Stadiums', add: 'Add stadium' },
  { id: 'accessory', label: 'Accessories', add: 'Add accessory' },
  { id: 'systems', label: 'Systems', add: 'Add system' },
  { id: 'people', label: 'People', add: 'Add person' },
] as const;

export type TabId = (typeof TABS)[number]['id'];
