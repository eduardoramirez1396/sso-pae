const CANTIDAD_FOCOS = 13;

const enCurva = (t: number, inicio: number, control: number, fin: number) =>
  Math.round((1 - t) ** 2 * inicio + 2 * (1 - t) * t * control + t ** 2 * fin);

export const FOCOS = Array.from({ length: CANTIDAD_FOCOS }, (_, i) => {
  const t = (i + 0.7) / 13.4;
  return { x: enCurva(t, 338, 800, 1262), y: enCurva(t, 38, 92, 38) };
});

export const LUCIERNAGAS = [
  { x: 250, y: 262 },
  { x: 60, y: 232 },
  { x: 520, y: 284 },
  { x: 700, y: 288 },
  { x: 930, y: 286 },
  { x: 1100, y: 284 },
  { x: 1300, y: 256 },
  { x: 1390, y: 208 },
  { x: 1510, y: 252 },
];
