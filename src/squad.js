// Everybody who can be in the squad, and what each one is good at.
// range: how far the weapon reaches; target: what a die must show; watch: false for those who cannot stand watch.
const PISTOL = { gun: true, range: 5, watch: false, melee: 0 };
export const ROLES = {
  chef: { gun: true, melee: 1 },
  fusilier1: { gun: true, melee: 0 },
  fusilier2: { gun: true, melee: 0 },
  flammes: { gun: false, melee: 0, charges: 6 },
  bouclier: { gun: false, melee: 1, shield: true },
  novak: { ...PISTOL, opensBadge: true },
  haddad: { gun: true, melee: 0 },
  ferrer: { ...PISTOL, heals: true },
  whitlock: { ...PISTOL, knowsPlans: true },
  silva: { gun: true, range: 4, target: 4, watch: false, melee: 1 },
  aronsen: { ...PISTOL, readsEchoes: true },
  petrov: { gun: false, melee: 1, digs: true },
  releve1: { gun: true, melee: 0 },
  releve2: { gun: true, melee: 0 },
  ...Object.fromEntries(
    Array.from({ length: 18 }, (_, i) => i + 3).map(n => [`releve${n}`, { gun: true, melee: 0 }]),
  ),
  vidal: { gun: true, melee: 0 },
};
export const SQUAD = [
  { role: 'chef', name: 'Diallo' },
  { role: 'fusilier1', name: 'Kerr' },
  { role: 'fusilier2', name: 'Tanaka' },
  { role: 'flammes', name: 'Brandt' },
  { role: 'bouclier', name: 'Moreno' },
  { role: 'novak', name: 'Novak' },
  { role: 'haddad', name: 'Haddad' },
  { role: 'ferrer', name: 'Ferrer' },
  { role: 'whitlock', name: 'Whitlock' },
  { role: 'silva', name: 'Silva' },
  { role: 'aronsen', name: 'Aronsen' },
  { role: 'petrov', name: 'Petrov' },
  { role: 'releve1', name: 'Okoro' },
  { role: 'releve2', name: 'Mbeki' },
  ...[
    'Traoré',
    'Lund',
    'Sato',
    'Reyes',
    'Adler',
    'Bakker',
    'Nunes',
    'Costa',
    'Ivers',
    'Moreau',
    'Haas',
    'Osei',
    'Lindh',
    'Vargas',
    'Duval',
    'Farah',
    'Kovac',
    'Marsh',
  ].map((name, i) => ({ role: `releve${i + 3}`, name })),
  { role: 'vidal', name: 'Vidal' },
];
export const FIRST = SQUAD.slice(0, 5).map(m => m.role);
export const nameOf = role => SQUAD.find(m => m.role === role)?.name ?? role;
/** The relief soldiers and Vidal share one figure. */
export const modelOf = role => (role.startsWith('releve') || role === 'vidal' ? 'releve' : role);
// In the code "points" are what the player reads as "secondes".
export const POINTS = 4;
export const WOUNDED_POINTS = 3;
export const RANGE = 12; // for watching and for flames
export const MOST = 6; // people on one floor
