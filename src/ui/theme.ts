// Dark palette (based on 彩彩's light one: same roles, darker surfaces, lighter text)
export const COLOR = {
  bg: 0x121212, boardBg: 0x1e1e1e, givenBg: 0x292929,
  lineThin: 0x3a3a3a, lineThick: 0xb8b8b8,
  selected: 0x6b5313, related: 0x2f2b1c, sameNumber: 0x1f3a5c,
  given: 0xf2f2f2, user: 0x82b6ff, note: 0xa0a0a0,
  errorText: 0xff6b6b, errorBg: 0x4a1f1f, win: 0x5cc97a,
  overlay: 0x000000, card: 0x262626, onAccent: 0x0e1a12,
};
export const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", Arial, sans-serif';

/** Centre of digit n's slot (3x3) inside a cell. */
export function noteOffset(n: number, cell: number) {
  const c = (n - 1) % 3, r = Math.floor((n - 1) / 3);
  return { x: cell / 6 + c * (cell / 3), y: cell / 6 + r * (cell / 3) };
}
