import {
  Application, BitmapFont, BitmapText, Container, type FederatedPointerEvent, Graphics, Rectangle, Text,
} from 'pixi.js';
import { Game } from '../core/game';
import { type Difficulty, DIFF_LABEL, generate } from '../core/generator';
import { PEERS } from '../core/solver';
import { COLOR, FONT, noteOffset } from './theme';

const S = 60, N = S * 9;
const NOTE_FONT = 'sudoku-note';

export class SudokuApp {
  private app = new Application();
  private ac = new AbortController();      // every DOM listener uses this signal; destroy() aborts them all
  private offs: (() => void)[] = [];       // Game subscriptions
  private timer = 0;
  private g = new Graphics();
  private board = new Container();
  private overlay = new Container();
  private vals: Text[] = [];
  private nts: BitmapText[][] = [];
  private bar = document.createElement('div');
  private pad = document.createElement('div');
  private status = document.createElement('div');
  private help = document.createElement('p');
  private noteBtn!: HTMLButtonElement;
  private undoBtn!: HTMLButtonElement;
  private redoBtn!: HTMLButtonElement;
  private numBtns: HTMLButtonElement[] = [];
  private game!: Game;
  private sel = -1;
  private noteMode = false;
  private diff: Difficulty = 'easy';
  private startAt = 0;
  private endAt = 0;
  private ready = false;
  private destroyed = false;

  constructor(private root: HTMLElement) {}

  async mount() {
    await this.app.init({ width: N, height: N, background: COLOR.boardBg, antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true });
    if (this.destroyed) { this.app.destroy(true, { children: true }); return; } // destroyed while initialising
    this.ready = true;

    BitmapFont.install({ name: NOTE_FONT, style: { fontFamily: FONT, fontSize: 15, fill: 0xffffff }, chars: '123456789', resolution: 2 });

    this.status.className = 'bar';
    this.bar.className = 'bar';
    this.pad.className = 'pad';
    this.help.className = 'help';
    this.help.textContent = '點格子後輸入數字；再按一次同數字＝清除。鍵盤：1–9 輸入、方向鍵移動、N 切換筆記、Backspace 清除、Ctrl+Z 復原、Ctrl+Y 重做。';
    this.root.append(this.status, this.app.canvas, this.pad, this.bar, this.help);

    this.board.addChild(this.g);
    for (let i = 0; i < 81; i++) {
      const x = (i % 9) * S, y = Math.floor(i / 9) * S;
      const row: BitmapText[] = [];
      for (let n = 1; n <= 9; n++) {
        const o = noteOffset(n, S);
        const t = new BitmapText({ text: String(n), style: { fontFamily: NOTE_FONT, fontSize: 15 } });
        t.anchor.set(0.5);
        t.tint = COLOR.note;
        t.position.set(x + o.x, y + o.y);
        t.visible = false;
        row.push(t);
        this.board.addChild(t);
      }
      this.nts.push(row);
      const v = new Text({ text: '', style: { fontSize: 34, fill: COLOR.user, fontFamily: FONT } });
      v.anchor.set(0.5);
      v.position.set(x + S / 2, y + S / 2 + 1);
      this.vals.push(v);
      this.board.addChild(v);
    }
    this.board.eventMode = 'static';
    this.board.cursor = 'pointer';
    this.board.hitArea = new Rectangle(0, 0, N, N);
    this.board.on('pointertap', this.onTap);
    this.app.stage.addChild(this.board, this.overlay);

    this.buildBar();
    window.addEventListener('keydown', this.onKey, { signal: this.ac.signal });
    this.timer = window.setInterval(() => this.drawStatus(), 1000);
    this.newGame();
  }

  private onTap = (e: FederatedPointerEvent) => {
    const p = e.getLocalPosition(this.board);
    const c = Math.floor(p.x / S), r = Math.floor(p.y / S);
    if (c < 0 || c > 8 || r < 0 || r > 8) return;
    this.sel = r * 9 + c;
    this.render();
  };

  private onKey = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLSelectElement || !this.game) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? this.game.redo() : this.game.undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); this.game.redo(); return; }
    if (mod || e.altKey) return;
    if (/^[1-9]$/.test(e.key)) { e.preventDefault(); return this.input(+e.key); }
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { e.preventDefault(); return this.erase(); }
    if (k === 'n') return this.toggleNotes();
    const dir: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const d = dir[e.key];
    if (!d) return;
    e.preventDefault();
    if (this.sel < 0) { this.sel = 40; this.render(); return; }
    const c = (this.sel % 9) + d[0], r = Math.floor(this.sel / 9) + d[1];
    if (c >= 0 && c < 9 && r >= 0 && r < 9) { this.sel = r * 9 + c; this.render(); }
  };

  private input(n: number) {
    if (this.sel < 0) return;
    this.noteMode ? this.game.toggleNote(this.sel, n) : this.game.setValue(this.sel, n);
  }
  private erase() { if (this.sel >= 0) this.game.erase(this.sel); }
  private toggleNotes() {
    this.noteMode = !this.noteMode;
    this.noteBtn.textContent = `筆記：${this.noteMode ? '開' : '關'}`;
    this.noteBtn.classList.toggle('on', this.noteMode);
  }

  private btn(parent: HTMLElement, label: string, fn: () => void) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', fn, { signal: this.ac.signal });
    parent.append(b);
    return b;
  }

  private buildBar() {
    for (let n = 1; n <= 9; n++) {
      this.numBtns.push(this.btn(this.pad, String(n), () => this.input(n)));
    }
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', '難度');
    for (const d of ['easy', 'medium', 'hard'] as Difficulty[]) sel.add(new Option(DIFF_LABEL[d], d));
    sel.addEventListener('change', () => { this.diff = sel.value as Difficulty; this.newGame(); }, { signal: this.ac.signal });
    this.bar.append(sel);
    this.btn(this.bar, '新遊戲', () => this.newGame());
    this.noteBtn = this.btn(this.bar, '筆記：關', () => this.toggleNotes());
    this.undoBtn = this.btn(this.bar, '復原', () => this.game.undo());
    this.redoBtn = this.btn(this.bar, '重做', () => this.game.redo());
    this.btn(this.bar, '清除', () => this.erase());
  }

  private newGame() {
    this.offs.forEach(f => f());
    this.game?.changed.clear(); this.game?.won.clear();
    const { puzzle, solution } = generate(this.diff);
    this.game = new Game(puzzle, solution);
    this.sel = -1;
    this.startAt = Date.now();
    this.endAt = 0;
    this.overlay.removeChildren().forEach(c => c.destroy({ children: true }));
    this.offs = [this.game.changed.on(() => this.render()), this.game.won.on(() => this.showWin())];
    this.render();
  }

  private elapsed() {
    const s = Math.floor(((this.endAt || Date.now()) - this.startAt) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  private drawStatus() {
    if (!this.game) return;
    this.status.textContent = `${DIFF_LABEL[this.diff]}　時間 ${this.elapsed()}　錯誤 ${this.game.mistakes}`;
  }

  private showWin() {
    this.endAt = Date.now();
    this.sel = -1;
    this.render();
    const bg = new Graphics().rect(0, 0, N, N).fill({ color: COLOR.overlay, alpha: 0.6 });
    const card = new Graphics().roundRect(N / 2 - 200, N / 2 - 140, 400, 280, 16).fill(COLOR.card).stroke({ width: 1, color: COLOR.lineThin });
    const title = new Text({ text: '完成！', style: { fontSize: 48, fontWeight: '700', fill: COLOR.win, fontFamily: FONT } });
    title.anchor.set(0.5); title.position.set(N / 2, N / 2 - 70);
    const info = new Text({
      text: `難度：${DIFF_LABEL[this.diff]}\n用時：${this.elapsed()}\n錯誤：${this.game.mistakes} 次`,
      style: { fontSize: 22, fill: COLOR.given, fontFamily: FONT, align: 'center', lineHeight: 34 },
    });
    info.anchor.set(0.5); info.position.set(N / 2, N / 2 + 10);
    const again = new Container();
    const ab = new Graphics().roundRect(-80, -26, 160, 52, 12).fill(COLOR.win);
    const at = new Text({ text: '再來一局', style: { fontSize: 22, fontWeight: '700', fill: COLOR.onAccent, fontFamily: FONT } });
    at.anchor.set(0.5);
    again.addChild(ab, at);
    again.position.set(N / 2, N / 2 + 92);
    again.eventMode = 'static';
    again.cursor = 'pointer';
    again.on('pointertap', () => setTimeout(() => this.newGame(), 0)); // don't destroy the button inside its own handler
    this.overlay.addChild(bg, card, title, info, again);
    this.overlay.alpha = 0;
    const t0 = performance.now();
    const fade = () => {
      if (this.destroyed) return;
      this.overlay.alpha = Math.min(1, (performance.now() - t0) / 250);
      if (this.overlay.alpha < 1) requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }

  private render() {
    const game = this.game, g = this.g.clear();
    const errs = new Set(game.errors());
    const rel = new Set(this.sel >= 0 ? PEERS[this.sel] : []);
    const selV = this.sel >= 0 ? game.values[this.sel] : 0;
    for (let i = 0; i < 81; i++) {
      const given = game.isGiven(i), v = game.values[i], nm = game.notes[i];
      let color = given ? COLOR.givenBg : COLOR.boardBg;
      if (rel.has(i)) color = COLOR.related;
      if (selV && v === selV) color = COLOR.sameNumber;
      if (errs.has(i)) color = COLOR.errorBg;
      if (i === this.sel) color = COLOR.selected;
      g.rect((i % 9) * S, Math.floor(i / 9) * S, S, S).fill(color);
      const t = this.vals[i];
      const txt = v ? String(v) : '';
      if (t.text !== txt) t.text = txt;
      t.style.fill = given ? COLOR.given : errs.has(i) ? COLOR.errorText : COLOR.user;
      t.style.fontWeight = given ? '700' : '400';
      for (let n = 1; n <= 9; n++) this.nts[i][n - 1].visible = !v && !!(nm & (1 << n));
    }
    for (let k = 1; k < 9; k++) if (k % 3) {
      g.moveTo(k * S, 0).lineTo(k * S, N).stroke({ width: 1, color: COLOR.lineThin });
      g.moveTo(0, k * S).lineTo(N, k * S).stroke({ width: 1, color: COLOR.lineThin });
    }
    for (let k = 0; k <= 9; k += 3) {
      const p = Math.min(N - 1.5, Math.max(1.5, k * S));
      g.moveTo(p, 0).lineTo(p, N).stroke({ width: 3, color: COLOR.lineThick });
      g.moveTo(0, p).lineTo(N, p).stroke({ width: 3, color: COLOR.lineThick });
    }
    this.numBtns.forEach((b, k) => { b.disabled = game.placed(k + 1) >= 9; });
    this.undoBtn.disabled = !game.canUndo();
    this.redoBtn.disabled = !game.canRedo();
    this.drawStatus();
  }

  destroy() {
    this.destroyed = true;
    this.ac.abort();                                   // keydown, buttons, select
    clearInterval(this.timer);
    this.offs.forEach(f => f()); this.offs = [];
    this.game?.changed.clear(); this.game?.won.clear();
    if (!this.ready) return;                           // mount() finishes the clean-up
    this.board.off('pointertap', this.onTap);
    this.status.remove(); this.pad.remove(); this.bar.remove(); this.help.remove();
    BitmapFont.uninstall(NOTE_FONT);
    this.app.destroy(true, { children: true });
  }
}
