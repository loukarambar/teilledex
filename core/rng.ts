// Générateur pseudo-aléatoire déterministe (mulberry32). Le store garde la graine : rejouer les mêmes
// commandes depuis la même graine redonne exactement le même combat (tests, replays, débogage).

export interface Rng {
  /** Nombre dans [0, 1). */
  next(): number;
  /** Graine courante, à réinjecter pour poursuivre la séquence. */
  readonly seed: number;
}

export function createRng(seed: number): Rng {
  let s = seed >>> 0;
  return {
    next(): number {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    get seed(): number { return s; },
  };
}

/** Entier dans [min, max] (bornes incluses). */
export const randInt = (rng: Rng, min: number, max: number): number => min + Math.floor(rng.next() * (max - min + 1));

/** Élément au hasard, ou undefined si la liste est vide. */
export const pick = <T>(rng: Rng, list: readonly T[]): T | undefined => list[Math.floor(rng.next() * list.length)];
