import { Condicion, ContenidoRegla, ItemRegla } from '../models/regla.model';
import { BuscarDato } from './contexto.util';
import { aNumero, limpio } from './valor.util';

type Tramo = [number | string, number | string];

// Los valores que acepta una condición de número o de fecha, de uno a otro.
function tramo(c: Condicion, numero: boolean): Tramo | null {
  const v = c.valores.map((x) => (numero ? aNumero(x) : x));
  const [menor, mayor] = numero ? [-Infinity, Infinity] : ['', '9999'];
  if (c.op === 'igual') return [v[0], v[0]];
  if (c.op === 'entre') return [v[0], v[1]];
  if (c.op === 'mayorIgual') return [v[0], mayor];
  if (c.op === 'menorIgual') return [menor, v[0]];
  return null;
}

// Todo lo que cumple b también cumple a.
function contiene(a: Condicion, b: Condicion, buscar: BuscarDato): boolean {
  if (a.dato !== b.dato || !!a.otro !== !!b.otro) return false;
  const valores = (c: Condicion) => c.valores.map(limpio).sort();
  if (a.op === b.op && valores(a).join('|') === valores(b).join('|')) return true;
  if (a.otro) return false;
  if (a.op === 'alguno' && b.op === 'alguno') return valores(b).every((v) => valores(a).includes(v));
  const tipo = buscar(a.dato)?.tipo;
  if (tipo !== 'numero' && tipo !== 'fecha') return false;
  const [x, y] = [tramo(a, tipo === 'numero'), tramo(b, tipo === 'numero')];
  return !!x && !!y && x[0] <= y[0] && x[1] >= y[1];
}

// Al ítem b nunca le toca, porque a está antes y ya recibe todos sus casos.
function tapa(a: ItemRegla, b: ItemRegla, buscar: BuscarDato): boolean {
  const todasDe = a.union === 'y' || a.condiciones.length === 1;
  const todasB = b.union === 'y' || b.condiciones.length === 1;
  if (todasDe && todasB) return a.condiciones.every((x) => b.condiciones.some((y) => contiene(x, y, buscar)));
  if (!todasDe && todasB) return a.condiciones.some((x) => b.condiciones.some((y) => contiene(x, y, buscar)));
  return false;
}

export function tapados(c: ContenidoRegla, buscar: BuscarDato): { item: number; por: number }[] {
  return c.items.flatMap((b, k) => {
    const por = c.items.findIndex((a, j) => j < k && tapa(a, b, buscar));
    return por < 0 ? [] : [{ item: k, por }];
  });
}

// Opciones que la regla podría devolver y ningún ítem da.
export function sinDar(c: ContenidoRegla): string[] {
  if (c.tipo !== 'tabla') return [];
  const opciones = c.salida.tipo === 'lista' ? (c.salida.opciones ?? []) : c.salida.tipo === 'sino' ? ['Sí', 'No'] : [];
  const dan = new Set([c.valor, ...c.items.map((i) => i.valor)]);
  return opciones.filter((o) => !dan.has(o));
}

// Los ítems ya reciben todas las opciones de un dato: no queda nadie fuera.
export function cubreTodo(c: ContenidoRegla, buscar: BuscarDato): boolean {
  const solas = c.items.filter((i) => i.condiciones.length === 1).map((i) => i.condiciones[0]);
  return solas.some((s) => {
    const d = buscar(s.dato);
    const opciones = d?.tipo === 'sino' ? ['Sí', 'No'] : d?.tipo === 'lista' ? (d.opciones ?? []) : [];
    const dichas = solas.filter((x) => x.dato === s.dato && !x.otro && x.op !== 'ninguno').flatMap((x) => x.valores);
    return opciones.length > 0 && opciones.every((o) => dichas.includes(o));
  });
}
