import { DefinicionDato } from '@features/reglas/models/dato.model';
import { aNumero, conMiles, textoValor } from '@features/reglas/utils/valor.util';

// Lo que trae una columna en la fila k.
export type Lector = (k: number) => string;

export interface Grupo {
  por: string[];
  filas: number[];
  sumas: number[];
}

export interface Juntado {
  grupos: Grupo[];
  // Cuántas filas entraron y cuántas no tenían qué sumar, por columna.
  entran: number;
  sumas: number[];
  sin: number[];
}

const SEPARA = '\u0001';
const ORDEN = new Intl.Collator('es', { numeric: true });

export function juntar(total: number, entra: (k: number) => boolean, por: Lector[], suma: Lector[]): Juntado {
  const grupos = new Map<string, Grupo>();
  const sumas = suma.map(() => 0);
  const sin = suma.map(() => 0);
  let entran = 0;
  for (let k = 0; k < total; k++) {
    if (!entra(k)) continue;
    entran++;
    const valores = por.map((leer) => leer(k));
    const clave = valores.join(SEPARA);
    let g = grupos.get(clave);
    if (!g) grupos.set(clave, (g = { por: valores, filas: [], sumas: suma.map(() => 0) }));
    g.filas.push(k);
    for (let i = 0; i < suma.length; i++) {
      const n = aNumero(suma[i](k));
      if (Number.isNaN(n)) sin[i]++;
      else {
        g.sumas[i] += n;
        sumas[i] += n;
      }
    }
  }
  return { grupos: [...grupos.values()].sort(enOrden), entran, sumas, sin };
}

// Primero por la primera columna, después por la segunda y así.
function enOrden(a: Grupo, b: Grupo): number {
  for (let i = 0; i < a.por.length; i++) if (a.por[i] !== b.por[i]) return ORDEN.compare(a.por[i], b.por[i]);
  return 0;
}

// La plata siempre con sus céntimos; lo demás, solo si los tiene.
export function sumaEscrita(def: DefinicionDato, n: number): string {
  const x = Math.round(n * 100) / 100;
  return conMiles(def.unidad === 'soles' ? x.toFixed(2) : String(x));
}

// En una tabla la unidad va en el título, no en cada celda.
export const celda = (def: DefinicionDato, v: string): string => (def.tipo === 'numero' ? conMiles(v) : textoValor(def, v)) || '—';
