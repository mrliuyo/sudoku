import { type Grid, peers } from './solver';

export class Emitter {
  private ls = new Set<() => void>();
  /** Returns the unsubscribe function. */
  on(f: () => void) { this.ls.add(f); return () => { this.ls.delete(f); }; }
  emit() { for (const f of [...this.ls]) f(); }
  clear() { this.ls.clear(); }
}

interface Change { i: number; v0: number; v1: number; n0: number; n1: number }

export class Game {
  readonly changed = new Emitter();
  readonly won = new Emitter();
  values: Grid;
  notes: number[] = Array(81).fill(0); // bitmask, bit n = digit n
  mistakes = 0;
  private undoS: Change[][] = [];
  private redoS: Change[][] = [];

  constructor(readonly puzzle: Grid, readonly solution: Grid) { this.values = [...puzzle]; }

  isGiven(i: number) { return this.puzzle[i] !== 0; }
  isComplete() { return this.values.every((v, i) => v === this.solution[i]); }
  errors(): number[] {
    return this.values.map((v, i) => (v && v !== this.solution[i] ? i : -1)).filter(i => i >= 0);
  }
  /** How many of digit n are placed correctly (used to grey out finished digits). */
  placed(n: number) { return this.values.filter((v, i) => v === n && v === this.solution[i]).length; }
  canUndo() { return this.undoS.length > 0 && !this.isComplete(); }
  canRedo() { return this.redoS.length > 0 && !this.isComplete(); }

  setValue(i: number, n: number) {
    if (this.isGiven(i) || this.isComplete()) return;
    if (this.values[i] === n) n = 0; // pressing the same digit again clears it
    if (n && n !== this.solution[i]) this.mistakes++;
    const ch: Change[] = [{ i, v0: this.values[i], v1: n, n0: this.notes[i], n1: n ? 0 : this.notes[i] }];
    if (n) for (const p of peers(i)) if (this.notes[p] & (1 << n))
      ch.push({ i: p, v0: this.values[p], v1: this.values[p], n0: this.notes[p], n1: this.notes[p] & ~(1 << n) });
    this.commit(ch);
  }

  toggleNote(i: number, n: number) {
    if (this.isGiven(i) || this.values[i] || this.isComplete()) return;
    this.commit([{ i, v0: 0, v1: 0, n0: this.notes[i], n1: this.notes[i] ^ (1 << n) }]);
  }

  erase(i: number) {
    if (this.isGiven(i) || this.isComplete() || (!this.values[i] && !this.notes[i])) return;
    this.commit([{ i, v0: this.values[i], v1: 0, n0: this.notes[i], n1: 0 }]);
  }

  undo() {
    if (this.isComplete()) return; // board locks once solved
    const c = this.undoS.pop(); if (!c) return;
    this.redoS.push(c); this.apply(c, false); this.changed.emit();
  }
  redo() {
    if (this.isComplete()) return;
    const c = this.redoS.pop(); if (!c) return;
    this.undoS.push(c); this.apply(c, true); this.changed.emit();
    if (this.isComplete()) this.won.emit();
  }

  private apply(cs: Change[], fwd: boolean) {
    for (const c of cs) { this.values[c.i] = fwd ? c.v1 : c.v0; this.notes[c.i] = fwd ? c.n1 : c.n0; }
  }
  private commit(cs: Change[]) {
    this.undoS.push(cs); this.redoS = [];
    this.apply(cs, true); this.changed.emit();
    if (this.isComplete()) this.won.emit();
  }
}
