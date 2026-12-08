export const ANCHO = 216;
export const ALTO = 88;
const ENTRE_X = 64;
const ENTRE_Y = 28;
const AIRE = 12;
export const MARGEN = 28;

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

export const dentro = (p: Punto, n: Punto, aire = 0): boolean =>
  p.x >= n.x - aire && p.x <= n.x + ANCHO + aire && p.y >= n.y - aire && p.y <= n.y + ALTO + aire;

// El lugar libre más cercano a donde se soltó.
export function libre(p: Punto, ocupados: Punto[]): Punto {
  const q = { x: Math.max(MARGEN, Math.round(p.x)), y: Math.max(MARGEN, Math.round(p.y)) };
  const choca = (a: Punto) => ocupados.some((o) => Math.abs(o.x - a.x) < ANCHO + AIRE && Math.abs(o.y - a.y) < ALTO + AIRE);
  if (!choca(q)) return q;
  const [dx, dy] = [ANCHO + ENTRE_X, ALTO + ENTRE_Y];
  const lejos = (a: Punto) => Math.hypot(a.x - q.x, a.y - q.y);
  return ocupados
    .flatMap((o) => [
      { x: q.x, y: o.y + dy },
      { x: q.x, y: o.y - dy },
      { x: o.x, y: o.y + dy },
      { x: o.x + dx, y: o.y },
      { x: o.x - dx, y: o.y },
    ])
    .filter((a) => a.x >= MARGEN && a.y >= MARGEN && !choca(a))
    .reduce((a, b) => (lejos(b) < lejos(a) ? b : a), { x: q.x, y: Math.max(...ocupados.map((o) => o.y)) + dy });
}
