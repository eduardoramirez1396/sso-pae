export const ANCHO = 216;
export const ALTO = 88;
const ENTRE_X = 64;
const ENTRE_Y = 24;
const AIRE = 12;
// Lo que sale la línea antes de doblar.
const CODO = 12;
const PASOS = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
export const MARGEN = 16;

export interface Punto {
  x: number;
  y: number;
}

// De izquierda a derecha: primero las que no necesitan de nadie, después las que usan su resultado.
// Las que no se conectan con ninguna van abajo, en filas.
export function acomodar(codigos: string[], usaTodas: (codigo: string) => string[], porFila: number): Record<string, Punto> {
  const usa = (c: string) => usaTodas(c).filter((x) => codigos.includes(x));
  const columna = (c: string, vistas: string[] = []): number => {
    const previas = usa(c).filter((x) => !vistas.includes(x));
    return previas.length ? 1 + Math.max(...previas.map((x) => columna(x, [...vistas, c]))) : 0;
  };
  const lugar = (columna: number, fila: number): Punto => ({
    x: MARGEN + columna * (ANCHO + ENTRE_X),
    y: MARGEN + fila * (ALTO + ENTRE_Y),
  });
  const enlazadas = new Set(codigos.flatMap((c) => (usa(c).length ? [c, ...usa(c)] : [])));
  const orden = [...codigos].sort((a, b) => a.localeCompare(b));
  const columnas: string[][] = [];
  orden.filter((c) => enlazadas.has(c)).forEach((c) => (columnas[columna(c)] ??= []).push(c));

  const fila = new Map<string, number>();
  const altura = (c: string) => {
    const l = usa(c).map((x) => fila.get(x) ?? 0);
    return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
  };
  const puestas = columnas.flatMap((l, k) => {
    // Cada una queda a la altura de las que usa, para que las líneas no se crucen.
    let sigue = 0;
    return [...l]
      .sort((a, b) => (k ? altura(a) - altura(b) : 0))
      .map((c) => {
        const f = k ? Math.max(sigue, Math.floor(altura(c))) : sigue;
        sigue = f + 1;
        fila.set(c, f);
        return [c, lugar(k, f)] as const;
      });
  });
  const desde = Math.max(-1, ...fila.values()) + 1;
  const sueltas = orden.filter((c) => !enlazadas.has(c)).map((c, i) => [c, lugar(i % porFila, desde + Math.floor(i / porFila))] as const);
  return Object.fromEntries([...puestas, ...sueltas]);
}

// Cuántas entran a lo ancho sin tener que deslizar.
export const caben = (ancho: number) => Math.max(1, Math.floor((ancho - MARGEN * 2 + ENTRE_X) / (ANCHO + ENTRE_X)));

export const salida = (p: Punto): Punto => ({ x: p.x + ANCHO, y: p.y + ALTO / 2 });
export const entrada = (p: Punto): Punto => ({ x: p.x, y: p.y + ALTO / 2 });

export function trazo(a: Punto, b: Punto): string {
  const m = Math.max(36, Math.abs(b.x - a.x) / 2);
  return `M${a.x} ${a.y}C${a.x + m} ${a.y} ${b.x - m} ${b.y} ${b.x} ${b.y}`;
}

// Por dónde pasa la línea sin quedar escondida: si en el camino hay otra regla, da la vuelta por debajo.
export function camino(a: Punto, b: Punto, otras: Punto[]): { d: string; medio: Punto } {
  const m = Math.max(36, Math.abs(b.x - a.x) / 2);
  const en = (t: number): Punto => {
    const [p, q, r, s] = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3];
    return { x: p * a.x + q * (a.x + m) + r * (b.x - m) + s * b.x, y: (p + q) * a.y + (r + s) * b.y };
  };
  if (b.x < a.x + CODO * 2) return vuelta(a, b, otras);
  const tapan = otras.filter((o) => PASOS.some((t) => dentro(en(t), o)));
  if (!tapan.length || b.x - a.x < ANCHO) return { d: trazo(a, b), medio: en(0.5) };
  const y = Math.max(...tapan.map((o) => o.y + ALTO)) + ENTRE_Y / 2;
  const [x1, x2] = [a.x + ENTRE_X, b.x - ENTRE_X];
  const d = `M${a.x} ${a.y}C${a.x + 40} ${a.y} ${a.x + 24} ${y} ${x1} ${y}L${x2} ${y}C${b.x - 24} ${y} ${b.x - 40} ${b.y} ${b.x} ${b.y}`;
  return { d, medio: { x: (x1 + x2) / 2, y } };
}

// La que usa quedó a la izquierda: la línea regresa por el espacio libre más cercano entre las filas.
function vuelta(a: Punto, b: Punto, otras: Punto[]): { d: string; medio: Punto } {
  const todas = [...otras, { x: a.x - ANCHO, y: a.y - ALTO / 2 }, { x: b.x, y: b.y - ALTO / 2 }];
  const [x1, x2] = [a.x + CODO, b.x - CODO];
  const cruza = (y: number) => todas.some((o) => y > o.y - 6 && y < o.y + ALTO + 6 && o.x < x1 && o.x + ANCHO > x2);
  const largo = (y: number) => Math.abs(a.y - y) + Math.abs(b.y - y);
  const pasos = todas.flatMap((o) => [o.y - ENTRE_Y / 2, o.y + ALTO + ENTRE_Y / 2]).filter((y) => y > 4 && !cruza(y));
  const y = pasos.sort((p, q) => largo(p) - largo(q))[0] ?? Math.max(...todas.map((o) => o.y + ALTO)) + ENTRE_Y / 2;
  const [s1, s2] = [Math.sign(y - a.y) * CODO, Math.sign(b.y - y) * CODO];
  const baja = `M${a.x} ${a.y}Q${x1} ${a.y} ${x1} ${a.y + s1}V${y - s1}Q${x1} ${y} ${a.x} ${y}`;
  return { d: `${baja}H${b.x}Q${x2} ${y} ${x2} ${y + s2}V${b.y - s2}Q${x2} ${b.y} ${b.x} ${b.y}`, medio: { x: (a.x + b.x) / 2, y } };
}

export const dentro = (p: Punto, n: Punto, aire = 0): boolean =>
  p.x >= n.x - aire && p.x <= n.x + ANCHO + aire && p.y >= n.y - aire && p.y <= n.y + ALTO + aire;

// Un lugar libre cerca de donde se soltó.
export function libre(p: Punto, ocupados: Punto[]): Punto {
  const q = { x: Math.max(MARGEN, Math.round(p.x)), y: Math.max(MARGEN, Math.round(p.y)) };
  while (ocupados.some((o) => Math.abs(o.x - q.x) < ANCHO + AIRE && Math.abs(o.y - q.y) < ALTO + AIRE)) q.y += ALTO + ENTRE_Y;
  return q;
}
