import { describe, it, expect } from 'vitest';
import { countSolutions, isValidSolution, solveRandom, peers } from '../src/core/solver';
import { generate, mulberry32, TARGET_CLUES, type Difficulty } from '../src/core/generator';
import { Game } from '../src/core/game';

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];

describe('solver', () => {
  it('an empty board has many solutions', () => expect(countSolutions(Array(81).fill(0), 2)).toBe(2));
  it('a random fill is a valid solution', () => expect(isValidSolution(solveRandom(Array(81).fill(0), mulberry32(1))!)).toBe(true));
  it('a repeated digit is invalid', () => {
    const s = solveRandom(Array(81).fill(0), mulberry32(2))!;
    s[0] = s[1];
    expect(isValidSolution(s)).toBe(false);
  });
  it('an empty cell or a wrong length is invalid', () => {
    const s = solveRandom(Array(81).fill(0), mulberry32(3))!;
    expect(isValidSolution(s.map((v, i) => (i === 0 ? 0 : v)))).toBe(false);
    expect(isValidSolution(s.slice(1))).toBe(false);
  });
  it('every cell has 20 peers', () => expect(peers(40).length).toBe(20));
});

describe('generator', () => {
  for (const d of DIFFS)
    it(`${d}: several seeds give a unique solution matching the answer`, () => {
      for (const seed of [42, 43, 44, 45, 46]) {
        const { puzzle, solution } = generate(d, mulberry32(seed));
        expect(countSolutions(puzzle, 2)).toBe(1);
        expect(isValidSolution(solution)).toBe(true);
        puzzle.forEach((v, i) => v && expect(v).toBe(solution[i]));
        expect(puzzle.filter(Boolean).length).toBeLessThanOrEqual(TARGET_CLUES[d] + 6);
      }
    }, 120000);

  it('clue counts get smaller as difficulty rises (average of 5 seeds)', () => {
    const avg = (d: Difficulty) =>
      [1, 2, 3, 4, 5].reduce((s, seed) => s + generate(d, mulberry32(seed)).puzzle.filter(Boolean).length, 0) / 5;
    const e = avg('easy'), m = avg('medium'), h = avg('hard');
    expect(e).toBeGreaterThan(m);
    expect(m).toBeGreaterThan(h);
  }, 120000);
});

describe('game', () => {
  const mk = () => { const { puzzle, solution } = generate('easy', mulberry32(7)); return new Game(puzzle, solution); };
  const fillAll = (g: Game) => g.values.forEach((v, i) => !v && g.setValue(i, g.solution[i]));

  it('marks errors, undo and redo', () => {
    const g = mk();
    const i = g.values.findIndex(v => !v), right = g.solution[i], wrong = (right % 9) + 1;
    g.setValue(i, wrong); expect(g.errors()).toContain(i); expect(g.mistakes).toBe(1);
    g.undo(); expect(g.values[i]).toBe(0);
    g.redo(); expect(g.values[i]).toBe(wrong);
  });
  it('pressing the same digit again clears the cell', () => {
    const g = mk(); const i = g.values.findIndex(v => !v);
    g.setValue(i, 3); g.setValue(i, 3); expect(g.values[i]).toBe(0);
  });
  it('filling every cell correctly wins', () => {
    const g = mk(); let won = false; g.won.on(() => (won = true));
    fillAll(g); expect(won).toBe(true);
  });
  it('a full board with one error does not win', () => {
    const g = mk(); let won = false; g.won.on(() => (won = true));
    const empties = g.values.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
    empties.forEach((i, k) => g.setValue(i, k === 0 ? (g.solution[i] % 9) + 1 : g.solution[i]));
    expect(won).toBe(false);
    expect(g.errors().length).toBe(1);
  });
  it('the board locks after winning, undo included', () => {
    const g = mk(); fillAll(g);
    const before = [...g.values];
    g.undo(); g.erase(g.values.findIndex((_, i) => !g.isGiven(i)));
    expect(g.values).toEqual(before);
    expect(g.canUndo()).toBe(false);
  });
  it('given cells cannot be changed', () => {
    const g = mk(); const i = g.values.findIndex(v => v);
    g.setValue(i, (g.values[i] % 9) + 1); expect(g.values[i]).toBe(g.puzzle[i]);
  });
  it('placing a digit clears it from peer notes, and undo restores them', () => {
    const g = mk();
    const i = g.values.findIndex((v, k) => !v && peers(k).some(p => !g.values[p]));
    const j = peers(i).find(p => !g.values[p])!;
    g.toggleNote(j, 5); expect(g.notes[j] & (1 << 5)).not.toBe(0);
    g.setValue(i, 5); expect(g.notes[j] & (1 << 5)).toBe(0);
    g.undo(); expect(g.notes[j] & (1 << 5)).not.toBe(0);
    g.toggleNote(j, 5); expect(g.notes[j] & (1 << 5)).toBe(0);
  });
  it('a new move after undo clears redo; empty stacks do nothing', () => {
    const g = mk();
    g.undo(); g.redo();
    const [a, b] = g.values.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
    g.setValue(a, 1); g.undo(); g.setValue(b, 1); g.redo();
    expect(g.values[a]).toBe(0);
  });
  it('counts correctly placed digits', () => {
    const g = mk(); fillAll(g);
    for (let n = 1; n <= 9; n++) expect(g.placed(n)).toBe(9);
  });
});
