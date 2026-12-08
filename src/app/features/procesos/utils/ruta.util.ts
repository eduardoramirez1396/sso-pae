import { ALTO, ANCHO, dentro, Punto } from './lienzo.util';

export type Lado = 'arriba' | 'derecha' | 'abajo' | 'izquierda';

// Por dónde sale y por dónde llega una línea. Sin decirlo, busca sola el mejor lado.
export interface Lados {
  de?: Lado;
  a?: Lado;
}

export const LADOS: { id: Lado; t: string; icono: string }[] = [
  { id: 'arriba', t: 'Arriba', icono: 'flecha-arriba' },
  { id: 'derecha', t: 'Derecha', icono: 'flecha-der' },
  { id: 'abajo', t: 'Abajo', icono: 'flecha-abajo' },
  { id: 'izquierda', t: 'Izquierda', icono: 'flecha-izq' },
];

export interface Ruta {
  d: string;
  medio: Punto;
  fin: Punto;
  // Hacia dónde apunta la flecha, en grados.
  gira: number;
  largo: number;
}

type Opcion = Ruta & { choques: number; costo: number };

const TODOS = LADOS.map((l) => l.id);
const HACIA: Record<Lado, Punto> = {
  arriba: { x: 0, y: -1 },
  derecha: { x: 1, y: 0 },
  abajo: { x: 0, y: 1 },
  izquierda: { x: -1, y: 0 },
};
const GIRA: Record<Lado, number> = { izquierda: 0, arriba: 90, derecha: 180, abajo: 270 };
// Se lee de izquierda a derecha, así que esos lados van primero.
const SALE: Record<Lado, number> = { derecha: 0, abajo: 35, arriba: 40, izquierda: 80 };
const LLEGA: Record<Lado, number> = { izquierda: 0, arriba: 40, abajo: 40, derecha: 80 };
const CODO = 12;
const RADIO = 10;
// La flecha queda justo antes de la ficha; a la derecha deja ver el punto.
const PUNTA: Record<Lado, number> = { izquierda: 3, arriba: 3, abajo: 3, derecha: 11 };
const CHOQUE = 1000;
const MUESTRAS = Array.from({ length: 31 }, (_, i) => (i + 1) / 32);

const distancia = (a: Punto, b: Punto) => Math.hypot(b.x - a.x, b.y - a.y);
export const correr = (p: Punto, l: Lado, n: number): Punto => ({ x: p.x + HACIA[l].x * n, y: p.y + HACIA[l].y * n });

export const borde = (n: Punto, l: Lado): Punto => ({
  x: n.x + (ANCHO * (1 + HACIA[l].x)) / 2,
  y: n.y + (ALTO * (1 + HACIA[l].y)) / 2,
});

// El punto de la ficha que está más cerca del puntero, si está cerca de alguno.
export function ladoCerca(p: Punto, n: Punto, hasta = 24): Lado | undefined {
  return TODOS.map((l) => ({ l, lejos: distancia(p, borde(n, l)) }))
    .sort((a, b) => a.lejos - b.lejos)
    .find((x) => x.lejos <= hasta)?.l;
}

// El lado de la ficha que mira hacia ese lugar.
export function ladoHacia(n: Punto, p: Punto): Lado {
  const [x, y] = [(p.x - n.x - ANCHO / 2) / ANCHO, (p.y - n.y - ALTO / 2) / ALTO];
  if (Math.abs(x) >= Math.abs(y)) return x < 0 ? 'izquierda' : 'derecha';
  return y < 0 ? 'arriba' : 'abajo';
}

function codos(a: Punto, la: Lado, b: Punto, lb?: Lado): [Punto, Punto, Punto, Punto] {
  const k = Math.min(130, Math.max(26, distancia(a, b) / 2));
  return [a, correr(a, la, k), lb ? correr(b, lb, k) : b, b];
}

const trazoCurvo = ([a, p, q, b]: Punto[]) => `M${a.x} ${a.y}C${p.x} ${p.y} ${q.x} ${q.y} ${b.x} ${b.y}`;

// La línea que todavía va con el puntero.
export const trazoLibre = (a: Punto, la: Lado, b: Punto): string => trazoCurvo(codos(a, la, b));

function curva(de: Punto, a: Punto, la: Lado, lb: Lado, otras: Punto[]): Opcion {
  const fin = correr(borde(a, lb), lb, PUNTA[lb]);
  const c = codos(borde(de, la), la, fin, lb);
  const en = (t: number): Punto => {
    const [p, q, r, s] = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3];
    return { x: p * c[0].x + q * c[1].x + r * c[2].x + s * c[3].x, y: p * c[0].y + q * c[1].y + r * c[2].y + s * c[3].y };
  };
  let [largo, choques, antes] = [0, 0, c[0]];
  for (const t of MUESTRAS) {
    const p = en(t);
    largo += distancia(antes, p);
    antes = p;
    if (p.x < 4 || p.y < 4 || dentro(p, de, -2) || dentro(p, a, -2) || otras.some((o) => dentro(p, o, 4))) choques++;
  }
  largo += distancia(antes, fin);
  return {
    d: trazoCurvo(c),
    medio: en(0.5),
    fin,
    gira: GIRA[lb],
    largo,
    choques,
    costo: largo + SALE[la] + LLEGA[lb] + choques * CHOQUE,
  };
}

const cruza = (p: Punto, q: Punto, o: Punto, aire: number) =>
  Math.max(p.x, q.x) > o.x - aire &&
  Math.min(p.x, q.x) < o.x + ANCHO + aire &&
  Math.max(p.y, q.y) > o.y - aire &&
  Math.min(p.y, q.y) < o.y + ALTO + aire;

// Cuando hay reglas en el camino, la línea da la vuelta por el espacio entre las filas.
// xa y xb: por qué costado rodea la ficha de la que sale y a la que llega, si hace falta.
function porFila(de: Punto, a: Punto, la: Lado, lb: Lado, y: number, otras: Punto[], xa?: number, xb?: number): Opcion {
  const [a0, fin] = [borde(de, la), correr(borde(a, lb), lb, PUNTA[lb])];
  const [a1, b1] = [correr(a0, la, CODO), correr(fin, lb, CODO)];
  const [x1, x2] = [xa ?? a1.x, xb ?? b1.x];
  const todos = [a0, a1, { x: x1, y: a1.y }, { x: x1, y }, { x: x2, y }, { x: x2, y: b1.y }, b1, fin].filter(
    (p, i, l) => !i || distancia(p, l[i - 1]) > 0.5,
  );
  const recta = (p: Punto, q: Punto, r: Punto) => (p.x === q.x && q.x === r.x) || (p.y === q.y && q.y === r.y);
  const puntos = todos.filter((p, i, l) => !i || i === l.length - 1 || !recta(l[i - 1], p, l[i + 1]));
  const tramos = puntos.slice(1).map((q, i) => [puntos[i], q] as const);
  const largo = tramos.reduce((n, [p, q]) => n + distancia(p, q), 0);
  const choques = tramos.reduce(
    (n, [p, q]) =>
      n +
      (Math.min(p.x, q.x) < 2 || Math.min(p.y, q.y) < 2 ? 3 : 0) +
      (cruza(p, q, de, -2) || cruza(p, q, a, -2) ? 3 : 0) +
      otras.filter((o) => cruza(p, q, o, 5)).length * 3,
    0,
  );
  const [p, q] = tramos.reduce((x, t) => (distancia(...t) > distancia(...x) ? t : x));
  return {
    d: doblado(puntos),
    medio: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
    fin,
    gira: GIRA[lb],
    largo,
    choques,
    costo: largo + SALE[la] + LLEGA[lb] + puntos.length * 10 + (y < Math.min(de.y, a.y) ? 6 : 0) + choques * CHOQUE,
  };
}

// Las esquinas, redondeadas.
function doblado(l: Punto[]): string {
  const hacia = (p: Punto, q: Punto, n: number): Punto => {
    const k = n / (distancia(p, q) || 1);
    return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
  };
  const esquinas = l.slice(1, -1).map((p, i) => {
    const r = Math.min(RADIO, distancia(l[i], p) / 2, distancia(p, l[i + 2]) / 2);
    const [x, y] = [hacia(p, l[i], r), hacia(p, l[i + 2], r)];
    return `L${x.x} ${x.y}Q${p.x} ${p.y} ${y.x} ${y.y}`;
  });
  return `M${l[0].x} ${l[0].y}${esquinas.join('')}L${l.at(-1)!.x} ${l.at(-1)!.y}`;
}

const mejor = (l: Opcion[]) => l.reduce((x, y) => (y.costo < x.costo ? y : x));

// El camino más corto y claro entre dos reglas, sin pasar por encima de otra.
export function ruta(de: Punto, a: Punto, otras: Punto[], fijos: Lados = {}): Ruta {
  const pares = (fijos.de ? [fijos.de] : TODOS).flatMap((la) => (fijos.a ? [fijos.a] : TODOS).map((lb) => [la, lb] as const));
  const directa = mejor(pares.map(([la, lb]) => curva(de, a, la, lb, otras)));
  if (!directa.choques) return directa;
  const medio = (de.y + a.y) / 2;
  const filas = [...new Set([...otras, de, a].flatMap((o) => [o.y - CODO, o.y + ALTO + CODO]))]
    .sort((x, y) => Math.abs(x - medio) - Math.abs(y - medio))
    .slice(0, 10);
  const vueltas = (xa: (number | undefined)[], xb: (number | undefined)[]) =>
    pares.flatMap(([la, lb]) => filas.flatMap((y) => xa.flatMap((i) => xb.map((j) => porFila(de, a, la, lb, y, otras, i, j)))));
  const costados = (n: Punto) => [undefined, n.x - CODO, n.x + ANCHO + CODO * 1.5];
  const simple = mejor([directa, ...vueltas([undefined], [undefined])]);
  // Si todavía pasa por encima de algo, también rodea las dos fichas.
  return simple.choques ? mejor([simple, ...vueltas(costados(de), costados(a))]) : simple;
}
