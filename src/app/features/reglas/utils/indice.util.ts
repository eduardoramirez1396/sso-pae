import { ItemRegla } from '../models/regla.model';
import { BuscarDato } from './contexto.util';
import { limpio } from './valor.util';

// Con menos, mirarlos uno por uno es igual de rápido.
const LARGA = 40;

interface Indice {
  dato: string;
  // Por lo que pide el primer dato, en qué ítems sale.
  items: Map<string, number[]>;
}

const hechos = new WeakMap<ItemRegla[], Indice | null>();

// Como el índice de un libro: en una tabla de miles de precios se va directo a los del ítem, sin leerla toda.
export function indiceDe(items: ItemRegla[], buscar: BuscarDato): Indice | null {
  if (items.length < LARGA) return null;
  let x = hechos.get(items);
  if (x === undefined) hechos.set(items, (x = armar(items, buscar)));
  return x;
}

function armar(items: ItemRegla[], buscar: BuscarDato): Indice | null {
  const dato = items[0].condiciones[0]?.dato ?? '';
  const d = buscar(dato);
  if (!d || d.varias || d.origen === 'situacion' || (d.tipo !== 'texto' && d.tipo !== 'lista')) return null;
  const l = new Map<string, number[]>();
  for (const [k, i] of items.entries()) {
    const x = i.condiciones[0];
    // Uno solo que no pida ese dato con un valor escrito obliga a leerlos todos.
    if (x?.dato !== dato || x.otro || i.union !== 'y' || (x.op !== 'igual' && x.op !== 'alguno')) return null;
    for (const v of new Set(x.valores.map(limpio))) {
      const suyos = l.get(v);
      if (suyos) suyos.push(k);
      else l.set(v, [k]);
    }
  }
  return { dato, items: l };
}
