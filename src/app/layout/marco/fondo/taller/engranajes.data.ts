const GRADOS = Math.PI / 180;
const MODULO = 12;

interface Pieza {
  x: number;
  y: number;
  dientes: number;
  color: string;
  sombra: string;
}

// Tres ruedas que encajan: la del medio mueve a las otras dos.
const PIEZAS: Pieza[] = [
  { x: 800, y: 166, dientes: 14, color: '#f2b233', sombra: '#dc9720' },
  { x: 934.7, y: 196, dientes: 9, color: '#8f9bb3', sombra: '#74809a' },
  { x: 681.2, y: 208, dientes: 7, color: '#e0862c', sombra: '#c26f1c' },
];

const radio = (dientes: number) => (MODULO * dientes) / 2;

function contorno(dientes: number): string {
  const paso = 360 / dientes;
  const r = radio(dientes);
  const puntos = Array.from({ length: dientes }, (_, k) =>
    [
      [-0.33, r - MODULO],
      [-0.15, r + MODULO * 0.75],
      [0.15, r + MODULO * 0.75],
      [0.33, r - MODULO],
    ].map(([f, d]) => {
      const a = (k + f) * paso * GRADOS;
      return `${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`;
    }),
  ).flat();
  return `M${puntos.join('L')}Z`;
}

// Ángulo de partida para que cada diente caiga en el hueco de la rueda del medio.
function encaje(centro: Pieza, p: Pieza): number {
  if (p === centro) return 0;
  const direccion = Math.atan2(p.y - centro.y, p.x - centro.x) / GRADOS;
  const paso = 360 / p.dientes;
  return direccion + 180 - paso * (0.5 - (direccion * centro.dientes) / 360);
}

export const ENGRANAJES = PIEZAS.map((p, i) => ({
  ...p,
  d: contorno(p.dientes),
  angulo: encaje(PIEZAS[0], p),
  alReves: i > 0,
  segundos: p.dientes * 2.2,
  centro: radio(p.dientes) * 0.34,
  huecos: [0, 72, 144, 216, 288].map((a) => ({
    x: Math.cos(a * GRADOS) * radio(p.dientes) * 0.58,
    y: Math.sin(a * GRADOS) * radio(p.dientes) * 0.58,
    r: radio(p.dientes) * 0.14,
  })),
}));
