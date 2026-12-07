import { type Grid, countSolutions, solveRandom } from './solver';

export type Difficulty = 'easy' | 'medium' | 'hard';
export const TARGET_CLUES: Record<Difficulty, number> = { easy: 40, medium: 32, hard: 26 };
export const DIFF_LABEL: Record<Difficulty, string> = { easy: '簡單', medium: '中等', hard: '困難' };

export function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function digOnce(d: Difficulty, rng: () => number) {
  const solution = solveRandom(Array(81).fill(0), rng)!;
  const puzzle = [...solution];
  const order = Array.from({ length: 81 }, (_, i) => i);
  for (let k = 80; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [order[k], order[j]] = [order[j], order[k]];
  }
  let clues = 81;
  for (const i of order) {
    if (clues <= TARGET_CLUES[d]) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle, 2) !== 1) puzzle[i] = keep; else clues--;
  }
  return { puzzle: puzzle as Grid, solution, clues };
}

/**
 * Builds a full solution, then removes cells in random order, putting a cell back
 * whenever the puzzle would stop having exactly one solution.
 * One pass can get stuck above the target, so it retries a few times and keeps the best.
 */
export function generate(d: Difficulty, rng: () => number = Math.random, tries = 4) {
  let best = digOnce(d, rng);
  for (let k = 1; k < tries && best.clues > TARGET_CLUES[d]; k++) {
    const next = digOnce(d, rng);
    if (next.clues < best.clues) best = next;
  }
  return { puzzle: best.puzzle, solution: best.solution };
}
