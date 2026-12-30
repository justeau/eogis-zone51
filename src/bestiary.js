// The enemies. points: steps in a turn; dice: in hand to hand; target: what a shot needs; hp: hits they take.
export const KINDS = {
  staff: { points: 4, dice: 2, target: 6, hp: 1 },
  dog: { points: 7, dice: 1, target: 5, hp: 1 },
  climber: { points: 5, dice: 2, target: 6, hp: 1 },
  brute: { points: 3, dice: 3, target: 5, hp: 2, smashes: true },
  mute: { points: 4, dice: 2, target: 6, hp: 1, silent: true }, // no echo: shown only when seen, or in the water
  mannequin: { points: 5, dice: 2, target: 5, hp: 1 }, // never moves while somebody looks at it
  double: { points: 4, dice: 2, target: 6, hp: 1, gun: 7 },
  origin: { points: 0, dice: 3, target: 7, hp: 99 }, // nothing can hurt it
};
export const kindOf = (enemy) => KINDS[enemy?.kind ?? 'staff'];
