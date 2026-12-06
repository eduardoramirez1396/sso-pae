/** Vaivén suave que se va apagando, como un péndulo. Si se repite, se suma al anterior y no da saltos. */
export function mecer(el: Element, grados: number, ms: number, crece = 0): void {
  const pasos = 48;
  const t = Array.from({ length: pasos + 1 }, (_, i) => i / pasos);
  const fuerza = (x: number) => Math.sin(Math.PI * Math.min(1, x * 5) * 0.5) * (1 - x) ** 1.6;
  el.animate({ rotate: t.map((x) => `${(Math.sin(x * Math.PI * 5) * fuerza(x) * grados).toFixed(3)}deg`) }, { duration: ms, composite: 'add' });
  if (crece) el.animate({ scale: t.map((x) => (1 + Math.sin(x * Math.PI) * (1 - x) * crece).toFixed(4)) }, { duration: ms });
}
