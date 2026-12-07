const PASOS = 70;
const VAIVENES = 6;

export function vibrar(el: Element, px: number, ms: number): void {
  const t = Array.from({ length: PASOS + 1 }, (_, i) => i / PASOS);
  const fuerza = (x: number) => Math.min(1, x * 6) * (1 - x) ** 1.5;
  el.animate(
    { translate: t.map((x) => `${(Math.sin(x * Math.PI * 2 * VAIVENES) * fuerza(x) * px).toFixed(2)}px 0`) },
    { duration: ms, composite: 'add' },
  );
}
