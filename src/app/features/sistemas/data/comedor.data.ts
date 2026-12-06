const CANTIDAD_FOCOS = 13;

const enCurva = (t: number, inicio: number, control: number, fin: number) =>
  Math.round((1 - t) ** 2 * inicio + 2 * (1 - t) * t * control + t ** 2 * fin);

export const FOCOS = Array.from({ length: CANTIDAD_FOCOS }, (_, i) => {
  const t = (i + 0.7) / 13.4;
  return { x: enCurva(t, 338, 800, 1262), y: enCurva(t, 38, 92, 38) };
});

const CANTIDAD_BANDERINES = 27;

const BANDERINES_POR_TRAMO = 5;

const BANDERINES = Array.from({ length: CANTIDAD_BANDERINES }, (_, i) => {
  const t = (i + 0.5) / CANTIDAD_BANDERINES;
  return { x: enCurva(t, 338, 800, 1262), y: enCurva(t, 38, 92, 38), rojo: i % 2 === 0 };
});

const dibujar = (banderines: typeof BANDERINES) => banderines.map((b) => `M${b.x - 13} ${b.y} h26 l-13 24Z`).join(' ');

// Cada tramo ondea entero: con un movimiento por banderín, una computadora lenta trabaja de más.
export const TRAMOS_BANDERINES = Array.from({ length: Math.ceil(CANTIDAD_BANDERINES / BANDERINES_POR_TRAMO) }, (_, k) => {
  const tramo = BANDERINES.slice(k * BANDERINES_POR_TRAMO, (k + 1) * BANDERINES_POR_TRAMO);
  return {
    y: tramo[Math.floor(tramo.length / 2)].y,
    rojos: dibujar(tramo.filter((b) => b.rojo)),
    blancos: dibujar(tramo.filter((b) => !b.rojo)),
  };
});

const COLORES_NAVIDAD = ['#e5383b', '#ffc83d', '#2fa866', '#3f8de0', '#f07fb4'];

const BOLAS_ARBOL = [
  { x: -20, y: -88 },
  { x: 8, y: -92 },
  { x: -6, y: -72 },
  { x: 24, y: -70 },
  { x: -34, y: -58 },
  { x: -14, y: -50 },
  { x: 10, y: -52 },
  { x: 34, y: -50 },
];

const conColor = <T>(luces: T[]) => luces.map((luz, i) => ({ ...luz, color: COLORES_NAVIDAD[i % COLORES_NAVIDAD.length] }));

const alternar = <T>(luces: T[]) => [luces.filter((_, i) => i % 2 === 0), luces.filter((_, i) => i % 2 === 1)];

export const LUCES_GUIRNALDA = alternar(conColor(FOCOS));
export const LUCES_ARBOL = alternar(conColor(BOLAS_ARBOL));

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
