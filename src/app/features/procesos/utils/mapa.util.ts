import { Regla } from '@features/reglas/models/regla.model';
import { reglasUsadas } from '@features/reglas/utils/contexto.util';
import { ultima } from '@features/reglas/utils/version.util';

export const ANCHO = 232;
export const ALTO = 78;
const ENTRE_X = 92;
const ENTRE_Y = 22;
const MARGEN = 8;

export interface Nodo {
  codigo: string;
  x: number;
  y: number;
}

export interface Mapa {
  nodos: Nodo[];
  lineas: { id: string; de: string; a: string; d: string }[];
  ancho: number;
  alto: number;
}

// De izquierda a derecha: primero las que no necesitan de nadie, después las que se apoyan en ellas.
export function trazarMapa(reglas: Regla[], buscar: (codigo: string) => Regla | undefined): Mapa {
  const todas = new Map<string, Regla>();
  const sumar = (r: Regla) => {
    if (todas.has(r.codigo)) return;
    todas.set(r.codigo, r);
    usa(r).forEach((c) => {
      const otra = buscar(c);
      if (otra) sumar(otra);
    });
  };
  const usa = (r: Regla) => reglasUsadas(ultima(r).contenido);
  reglas.forEach(sumar);

  const columna = (codigo: string, vistas: string[] = []): number => {
    const r = todas.get(codigo);
    const previas = r ? usa(r).filter((c) => todas.has(c) && !vistas.includes(c)) : [];
    return previas.length ? 1 + Math.max(...previas.map((c) => columna(c, [...vistas, codigo]))) : 0;
  };
  const enlazadas = new Set([...todas.values()].flatMap((r) => (usa(r).length ? [r.codigo, ...usa(r)] : [])));
  const columnas: string[][] = [];
  // Las que no se conectan con ninguna van al final de la primera columna.
  [...todas.keys()]
    .sort((a, b) => Number(enlazadas.has(b)) - Number(enlazadas.has(a)) || a.localeCompare(b))
    .forEach((c) => (columnas[columna(c)] ??= []).push(c));

  const filas = Math.max(...columnas.map((c) => c?.length ?? 0), 1);
  const nodos = columnas.flatMap((l, k) =>
    (l ?? []).map((codigo, i) => ({ codigo, x: MARGEN + k * (ANCHO + ENTRE_X), y: MARGEN + i * (ALTO + ENTRE_Y) })),
  );
  const en = (codigo: string) => nodos.find((n) => n.codigo === codigo)!;
  const lineas = [...todas.values()].flatMap((r) =>
    usa(r)
      .filter((c) => todas.has(c))
      .map((c) => {
        const [a, b] = [en(c), en(r.codigo)];
        const [x1, y1, x2, y2] = [a.x + ANCHO, a.y + ALTO / 2, b.x - 7, b.y + ALTO / 2];
        const m = Math.max(40, (x2 - x1) / 2);
        return { id: `${c}-${r.codigo}`, de: c, a: r.codigo, d: `M${x1} ${y1}C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}` };
      }),
  );
  return {
    nodos,
    lineas,
    ancho: MARGEN * 2 + columnas.length * ANCHO + (columnas.length - 1) * ENTRE_X,
    alto: MARGEN * 2 + filas * ALTO + (filas - 1) * ENTRE_Y,
  };
}
