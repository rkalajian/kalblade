import type { Inventory, System } from './schema';

/** `slots` is a comma-separated list, top to bottom; a trailing `?` marks an optional slot. */
const system = (id: string, name: string, fam: string, slots: string): System => ({
  id,
  name,
  fam,
  slots: slots.split(',').map((s) => ({ n: s.replace('?', ''), opt: s.endsWith('?') })),
});

// Ids and slot names are stored in users' files. Renaming one orphans saved data.
export const BUILTIN_SYSTEMS: readonly System[] = [
  system('pl', 'Plastic: standard', 'Plastic', 'Bit Chip,Attack Ring,Weight Disk,Spin Gear,Blade Base,Support Part?'),
  system('pleg', 'Plastic: Engine Gear', 'Plastic', 'Bit Chip,Attack Ring,Weight Disk,Engine Gear,Blade Base,Support Part?'),
  system('hms', 'Hard Metal System (HMS)', 'HMS', 'Bit Protector,Attack Ring,Weight Disk?,Running Core'),
  system('mf', 'Metal: Fusion / Masters', 'Metal', 'Face Bolt,Energy Ring,Fusion Wheel,Spin Track,Performance Tip'),
  system('m4d', 'Metal: 4D (Metal Fury)', 'Metal', 'Face Bolt,Energy Ring,4D Fusion Wheel,Spin Track,Performance Tip'),
  system('mzg', 'Metal: Shogun Steel / Zero-G', 'Metal', 'Face Bolt,Element Wheel,Warrior Wheel,Spin Track,Performance Tip'),
  system('bs', 'Burst: single, dual, God', 'Burst', 'Energy Layer,Forge Disc,Disc Frame?,Driver'),
  system('bcz', 'Burst: Cho-Z / Turbo', 'Burst', 'Energy Layer,Level Chip?,Forge Disc,Disc Frame?,Driver'),
  system('bgt', 'Burst: GT / Rise', 'Burst', 'Gatinko Chip,Layer Weight?,Layer Base,Forge Disc,Disc Frame?,Driver'),
  system('bsk', 'Burst: Superking / Surge', 'Burst', 'Superking Chip,Ring,Chassis,Forge Disc?,Driver'),
  system('bdb', 'Burst: Dynamite Battle / BU', 'Burst', 'Core,Blade,Armor?,Forge Disc,Driver'),
  system('bqd', 'Burst: QuadDrive / QuadStrike', 'Burst', 'Energy Layer,Forge Disc,Driver,Armor Tip?'),
  // Hasbro's Pro Series fits only itself, so it is its own generation.
  system('bpro', 'Burst: Pro Series', 'BurstPro', 'Energy Layer,Layer Ring?,Forge Disc,Disc Frame?,Performance Tip'),
  system('bprogt', 'Burst: Pro Series GT', 'BurstPro', 'GT Chip,Layer Weight?,Energy Layer Base,Forge Disc,Disc Frame?,Performance Tip'),
  system('bx', 'X: Basic and Unique (BX, UX)', 'X', 'Blade,Ratchet,Bit'),
  system('cx', 'X: Custom (CX)', 'X', 'Lock Chip,Main Blade,Assist Blade,Ratchet,Bit'),
  system('cxx', 'X: Custom Expand (CX)', 'X', 'Lock Chip,Metal Blade,Over Blade,Assist Blade,Ratchet,Bit'),
];

export const FAMILY_NAMES: Readonly<Record<string, string>> = {
  Plastic: 'Plastic (original)',
  HMS: 'HMS',
  Metal: 'Metal Fight / Fusion',
  Burst: 'Burst',
  BurstPro: 'Burst Pro Series',
  X: 'Beyblade X',
};
export const BRANDS = ['Takara Tomy', 'Hasbro', 'Other / unofficial', 'Unknown'] as const;
export const CONDITIONS = ['New, sealed', 'Like new', 'Used', 'Worn', 'Damaged / for parts'] as const;
export const SPINS = ['Right', 'Left', 'Dual', 'Unknown'] as const;
export const ACCESSORY_CATEGORIES = [
  'Launcher', 'Ripcord / winder', 'Grip', 'Launcher attachment', 'Case / storage', 'Tool', 'Stickers', 'Other',
] as const;

export const allSystems = (inv: Inventory): System[] => [...BUILTIN_SYSTEMS, ...inv.systems];
export const findSystem = (inv: Inventory, id: string) => allSystems(inv).find((s) => s.id === id);
export const families = (inv: Inventory): string[] => [...new Set(allSystems(inv).map((s) => s.fam))];
export const familyName = (fam?: string): string => (fam && FAMILY_NAMES[fam]) || fam || 'Any generation';
export const slotsInFamily = (inv: Inventory, fam: string): string[] => [
  ...new Set(allSystems(inv).filter((s) => s.fam === fam).flatMap((s) => s.slots.map((x) => x.n))),
];
