import { DefinicionDato } from '../models/dato.model';
import { Formula } from '../models/formula.model';
import { Condicion, ContenidoRegla, ItemRegla, Toma } from '../models/regla.model';
import { BuscarDato, buscarAntes, buscarEn, Fuente, tiposPorPaso } from './contexto.util';
import { aNumero, limpio, valorValido } from './valor.util';

export interface Revision {
  valor: string;
  items: Record<string, string>;
  condiciones: Record<string, string>;
  formulas: Record<string, string>;
  // Pasos que no encajan con lo anterior.
  pasos: Record<string, string>;
  salida: string;
  hasta: string;
  // Lo que falta para pedir la aprobación, en palabras simples.
  faltan: string[];
  faltaFicha: boolean;
}

const LISTA = new Intl.ListFormat('es');

export const textoFaltan = (faltan: string[]): string => (faltan.length ? `Falta: ${LISTA.format(faltan)}.` : '');

export function errorDefinicion(d: DefinicionDato): string {
  if (d.nombre.trim().length < 2) return 'Escribe el nombre.';
  if (d.tipo !== 'lista') return '';
  const o = d.opciones ?? [];
  if (o.length < 2) return 'Agrega al menos dos opciones.';
  return new Set(o.map(limpio)).size < o.length ? 'Hay opciones repetidas.' : '';
}

export const puedeCalcularse = (d: DefinicionDato) => d.tipo === 'numero' || d.tipo === 'fecha';

function errorCondicion(c: Condicion, buscar: BuscarDato): string {
  const d = buscar(c.dato);
  if (!d) return 'Elige el dato.';
  if (c.otro) {
    const otro = buscar(c.valores[0] ?? '');
    if (!otro) return 'Elige con qué se compara.';
    if (otro.id === d.id) return 'Se compara consigo mismo.';
    return otro.tipo === d.tipo ? '' : 'No se pueden comparar.';
  }
  const pedidos = c.op === 'entre' ? 2 : 1;
  if (c.valores.length < pedidos || c.valores.some((v) => !v.trim())) return 'Falta el valor.';
  if (c.valores.some((v) => !valorValido(d, v))) return 'El valor no corresponde.';
  if (c.op !== 'entre') return '';
  const [a, b] = c.valores;
  const alReves = d.tipo === 'numero' ? aNumero(a) > aNumero(b) : a > b;
  return alReves ? 'El primero debe ser menor que el segundo.' : '';
}

const firmaCondicion = (c: Condicion) =>
  [c.dato, c.op, c.otro ? 'otro' : '', ...(c.op === 'entre' ? c.valores : c.valores.map(limpio).sort())].join('|');

const firmaItem = (i: ItemRegla) => `${i.condiciones.length > 1 ? i.union : ''}#${i.condiciones.map(firmaCondicion).sort().join('#')}`;

function revisarFormula(f: Formula, buscar: BuscarDato, repetida: boolean, r: Revision): void {
  const tipos = tiposPorPaso(f, buscar);
  f.pasos.forEach((p, k) => {
    const puesto = p.dato ? buscar(p.dato) : p.numero;
    if (!puesto) r.pasos[p.id] = 'Elige un dato o escribe un número.';
    else if (!tipos[k] && (!k || tipos[k - 1])) r.pasos[p.id] = 'Aquí no va ese dato.';
    else if (p.op === 'entre' && k && p.numero && aNumero(p.numero) === 0) r.pasos[p.id] = 'No se puede dividir entre cero.';
  });
  if (f.nombre.trim().length < 2) r.formulas[f.id] = 'Ponle un nombre.';
  else if (repetida) r.formulas[f.id] = 'Ya hay una fórmula con ese nombre.';
  else if (f.pasos.some((p) => r.pasos[p.id])) r.formulas[f.id] = 'Está sin terminar.';
}

export function revisar(c: ContenidoRegla, fuente: Fuente, version: number, cambio: string): Revision {
  const buscar = buscarEn(c.formulas, fuente);
  const r: Revision = {
    valor: '',
    items: {},
    condiciones: {},
    formulas: {},
    pasos: {},
    salida: errorDefinicion(c.salida),
    hasta: '',
    faltan: [],
    faltaFicha: false,
  };
  const tomaBien = (x: Toma) => (x.formula ? buscar(x.formula)?.tipo === c.salida.tipo : valorValido(c.salida, x.valor));

  if (c.tipo !== 'parametro')
    c.formulas.forEach((f, k) =>
      revisarFormula(
        f,
        buscarAntes(c.formulas, k, fuente),
        c.formulas.slice(0, k).some((x) => limpio(x.nombre) === limpio(f.nombre)),
        r,
      ),
    );
  if (c.tipo === 'formula' && !r.salida && !puedeCalcularse(c.salida)) r.salida = 'Lo que se calcula es un número o una fecha.';
  if (c.tipo === 'formula') r.valor = c.formula ? (tomaBien(c) ? '' : 'Esa fórmula no da lo que la regla responde.') : 'Elige la fórmula.';
  else if (c.tipo === 'parametro') r.valor = tomaBien(c) ? '' : c.valor ? 'El valor no corresponde.' : 'Escribe el valor.';
  else if ((c.valor || c.formula) && !tomaBien(c)) r.valor = 'El valor no corresponde.';
  if (c.tipo === 'tabla') {
    const firmas = new Map<string, number>();
    c.items.forEach((i, k) => {
      const vistas = new Set<string>();
      for (const x of i.condiciones) {
        const firma = firmaCondicion(x);
        const error = errorCondicion(x, buscar) || (vistas.has(firma) ? 'Esta condición está repetida.' : '');
        if (error) r.condiciones[x.id] = error;
        vistas.add(firma);
      }
      const antes = firmas.get(firmaItem(i));
      if (!i.condiciones.length) r.items[i.id] = 'Agrega una condición.';
      else if (antes && !i.condiciones.some((x) => r.condiciones[x.id])) r.items[i.id] = `Pide lo mismo que el ítem ${antes}.`;
      else if (!tomaBien(i)) r.items[i.id] = i.formula ? 'Esa fórmula no da lo que la regla responde.' : 'Falta lo que responde.';
      if (!antes) firmas.set(firmaItem(i), k + 1);
    });
  }
  if (c.desde && c.hasta && c.hasta < c.desde) r.hasta = 'Debe ser después del inicio.';

  const hay = (x: Record<string, string>) => Object.keys(x).length > 0;
  const sinNombre = c.salida.nombre.trim().length < 2;
  if (r.salida && !sinNombre) r.faltan.push('las respuestas posibles');
  if (hay(r.formulas)) r.faltan.push('terminar las fórmulas');
  if (c.tipo === 'parametro' && r.valor) r.faltan.push('el valor');
  if (c.tipo === 'formula' && r.valor && !hay(r.formulas)) r.faltan.push('elegir la fórmula');
  if (c.tipo === 'tabla') {
    if (!c.items.length) r.faltan.push('al menos un ítem');
    else if (hay(r.items) || hay(r.condiciones) || r.valor) r.faltan.push('completar los ítems');
  }
  const antes = r.faltan.length;
  if (sinNombre) r.faltan.push('qué responde');
  if (!c.sistemas.length) r.faltan.push('el sistema');
  if (!c.dueno) r.faltan.push('el dueño');
  if (!c.ambito) r.faltan.push('el ámbito');
  if (c.sustento.trim().length < 5) r.faltan.push('el sustento');
  if (r.hasta) r.faltan.push('la fecha de fin');
  if (version > 1 && cambio.trim().length < 5) r.faltan.push('qué cambia');
  r.faltaFicha = r.faltan.length > antes;
  return r;
}
