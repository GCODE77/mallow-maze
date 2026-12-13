export function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

export function mulberry32(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed: number | string) {
  const n = typeof seed === "number" ? seed >>> 0 : xmur3(String(seed))();
  const rng = mulberry32(n || 1);
  return {
    seed: n || 1,
    next: rng,
    range(a: number, b: number) {
      return a + rng() * (b - a);
    },
    int(a: number, b: number) {
      return a + Math.floor(rng() * (b - a));
    },
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(rng() * arr.length)] as T;
    },
    chance(p: number) {
      return rng() < p;
    },
    shuffle<T>(arr: T[]): T[] {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = arr[i] as T;
        arr[i] = arr[j] as T;
        arr[j] = tmp;
      }
      return arr;
    },
  };
}

export type Rng = ReturnType<typeof makeRng>;
