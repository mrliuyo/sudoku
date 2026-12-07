export type Grid = number[]; // 81 cells, 0 = empty

/** The 20 cells sharing a row, column or box with cell i. */
export const peers = (i: number): number[] => {
  const r = Math.floor(i / 9), c = i % 9, br = r - (r % 3), bc = c - (c % 3), s = new Set<number>();
  for (let k = 0; k < 9; k++) {
    s.add(r * 9 + k);
    s.add(k * 9 + c);
    s.add((br + Math.floor(k / 3)) * 9 + bc + (k % 3));
  }
  s.delete(i);
  return [...s];
};
export const PEERS: readonly number[][] = Array.from({ length: 81 }, (_, i) => peers(i));

/** Bitmask of digits still allowed in cell i (bit n = digit n). */
export function candMask(g: Grid, i: number): number {
  let used = 0;
  for (const p of PEERS[i]) used |= 1 << g[p];
  return ~used & 0x3fe;
}

/** Empty cell with the fewest candidates (MRV heuristic). */
function pickCell(g: Grid): { i: number; m: number } | null {
  let best = -1, bm = 0, bc = 10;
  for (let i = 0; i < 81; i++) if (!g[i]) {
    const m = candMask(g, i);
    let n = 0;
    for (let x = m; x; x &= x - 1) n++;
    if (n < bc) { best = i; bm = m; bc = n; if (n <= 1) break; }
  }
  return best < 0 ? null : { i: best, m: bm };
}

/** Counts solutions, stopping once `limit` is reached. */
export function countSolutions(grid: Grid, limit = 2): number {
  const g = [...grid];
  const go = (): number => {
    const c = pickCell(g);
    if (!c) return 1;
    let total = 0;
    for (let n = 1; n <= 9 && total < limit; n++)
      if (c.m & (1 << n)) { g[c.i] = n; total += go(); g[c.i] = 0; }
    return total;
  };
  return go();
}

/** Fills the grid with a random valid solution (rng injectable for tests). */
export function solveRandom(grid: Grid, rng: () => number): Grid | null {
  const g = [...grid];
  const go = (): boolean => {
    const c = pickCell(g);
    if (!c) return true;
    const ns = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => c.m & (1 << n));
    for (let k = ns.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [ns[k], ns[j]] = [ns[j], ns[k]];
    }
    for (const n of ns) { g[c.i] = n; if (go()) return true; }
    g[c.i] = 0;
    return false;
  };
  return go() ? g : null;
}

export function isValidSolution(g: Grid): boolean {
  if (g.length !== 81 || g.some(v => v < 1 || v > 9)) return false;
  return g.every((v, i) => PEERS[i].every(p => g[p] !== v));
}
