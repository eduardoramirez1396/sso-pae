import { uuid } from '@core/cripto/aleatorio.util';
import { OPERACIONES } from '../data/operaciones.data';
import { OPERADORES } from '../data/tipos-dato.data';
import { Dato } from '../models/dato.model';
import { Formula } from '../models/formula.model';
import { Condicion, ContenidoRegla, ItemRegla } from '../models/regla.model';
import { BuscarDato, tipoFormula } from './contexto.util';
import { itemNuevo, pasoNuevo } from './item.util';

const MAXIMO_ITEMS = 6;

export const condicionDe = (d: Dato, ...valores: string[]): Condicion => ({
  id: uuid(),
  dato: d.id,
  op: OPERADORES[d.tipo][0].op,
  valores,
});

const enBlanco = (i: ItemRegla) => !i.valor && !i.formula && i.condiciones.every((c) => !c.dato);

// Un valor o una fórmula para todos pasa a ser lo que vale cuando no se cumple ningún ítem.
const comoTabla = (c: ContenidoRegla): ContenidoRegla => (c.tipo === 'tabla' ? c : { ...c, tipo: 'tabla', items: [] });

const conCondicion = (...condiciones: Condicion[]): ItemRegla => ({ ...itemNuevo(), condiciones });

// El dato entra al final de la fórmula, o en el primer lugar que esté vacío.
export function pasoCon(f: Formula, d: Dato, buscar: BuscarDato): Formula | null {
  const k = f.pasos.findIndex((p) => !p.dato && !p.numero);
  if (k === 0) return { ...f, pasos: f.pasos.map((p, i) => (i ? p : { ...p, dato: d.id })) };
  const antes = k > 0 ? { ...f, pasos: f.pasos.slice(0, k) } : f;
  const ops = OPERACIONES[tipoFormula(antes, buscar) ?? 'numero']?.filter((o) => o.con === d.tipo) ?? [];
  if (!ops.length) return null;
  const op = (k > 0 && ops.find((o) => o.op === f.pasos[k].op)?.op) || ops[0].op;
  if (k > 0) return { ...f, pasos: f.pasos.map((p, i) => (i === k ? { ...p, op, dato: d.id } : p)) };
  return { ...f, pasos: [...f.pasos, { ...pasoNuevo(op), dato: d.id }] };
}

// Lo mínimo para que una regla empiece a usar un dato o el resultado de otra. Lo que falta se completa en la regla.
export function conUso(c: ContenidoRegla, d: Dato, buscar: BuscarDato): ContenidoRegla {
  const principal = c.tipo === 'formula' ? c.formulas.find((f) => f.id === c.formula) : undefined;
  const nueva = principal && (d.tipo === 'numero' || d.tipo === 'fecha') ? pasoCon(principal, d, buscar) : null;
  if (nueva) return { ...c, formulas: c.formulas.map((f) => (f.id === nueva.id ? nueva : f)) };
  const t = comoTabla(c);
  const quedan = t.items.filter((i) => !enBlanco(i));
  const opciones = d.tipo === 'sino' ? ['Sí', 'No'] : d.tipo === 'lista' ? (d.opciones ?? []) : [];
  // Si recién empieza, queda un ítem listo por cada resultado posible.
  const porOpcion = !quedan.length && opciones.length > 1 && opciones.length <= MAXIMO_ITEMS;
  const nuevos = porOpcion ? opciones.map((o) => conCondicion(condicionDe(d, o))) : [conCondicion(condicionDe(d))];
  return { ...t, items: [...quedan, ...nuevos] };
}

// Una situación especial se mira antes que todo lo demás.
export function conSituacion(c: ContenidoRegla, situacion: Dato, nombre: string): ContenidoRegla {
  const t = comoTabla(c);
  return { ...t, items: [conCondicion(condicionDe(situacion, nombre)), ...t.items.filter((i) => !enBlanco(i))] };
}

export function sinUso(c: ContenidoRegla, id: string): ContenidoRegla {
  const usa = (x: Condicion) => x.dato === id || (!!x.otro && x.valores.includes(id));
  const items = c.items.flatMap((i) => {
    const quedan = i.condiciones.filter((x) => !usa(x));
    return quedan.length === i.condiciones.length ? [i] : quedan.length ? [{ ...i, condiciones: quedan }] : [];
  });
  const formulas = c.formulas.map((f) => {
    const pasos = f.pasos.filter((p) => p.dato !== id);
    return pasos.length === f.pasos.length ? f : { ...f, pasos: pasos.length ? pasos : [pasoNuevo('mas')] };
  });
  if (c.tipo !== 'tabla' || items.length) return { ...c, formulas, items };
  // Sin ítems vuelve a ser lo que era: una cuenta o un valor para todos.
  if (c.formula) return { ...c, formulas, items, tipo: 'formula' };
  return c.valor ? { ...c, formulas, items, tipo: 'parametro' } : { ...c, formulas, items: [itemNuevo()] };
}
