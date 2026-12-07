export function reordenar<T>(l: readonly T[], i: number, j: number, antes: boolean): T[] {
  const r = [...l];
  if (i === j || i < 0 || j < 0 || i >= l.length || j >= l.length) return r;
  const [x] = r.splice(i, 1);
  const k = (j > i ? j - 1 : j) + (antes ? 0 : 1);
  r.splice(k, 0, x);
  return r;
}
