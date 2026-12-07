// 彩彩's palette
export const COLOR = {
  bg: 0xfaf6ef, boardBg: 0xffffff, givenBg: 0xf3efe6,
  lineThin: 0xc9c2b4, lineThick: 0x3a3631,
  selected: 0xffd966, related: 0xfff1c9, sameNumber: 0xbfe0ff,
  given: 0x2b2926, user: 0x2f6fd6, note: 0x7a746a,
  errorText: 0xd93a3a, errorBg: 0xffd9d9, win: 0x4caf6a,
};
export const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", Arial, sans-serif';

/** Centre of digit n's slot (3x3) inside a cell. */
export function noteOffset(n: number, cell: number) {
  const c = (n - 1) % 3, r = Math.floor((n - 1) / 3);
  return { x: cell / 6 + c * (cell / 3), y: cell / 6 + r * (cell / 3) };
}
