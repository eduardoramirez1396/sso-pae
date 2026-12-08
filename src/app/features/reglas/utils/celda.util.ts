import { uuid } from '@core/cripto/aleatorio.util';
import { diaDe, isoDe } from '@core/tiempo/fechas.util';
import { OPERADORES, OPERADORES_DATO } from '../data/tipos-dato.data';
import { Dato } from '../models/dato.model';
import { Condicion, ContenidoRegla, ItemRegla, Operador } from '../models/regla.model';
import { BuscarDato } from './contexto.util';
import { textoCondicion, textoItem, textoToma } from './describir.util';
import { leerValor, opcionesDe, porQueNo } from './leer.util';
import { conMiles, fechaCorta, limpio } from './valor.util';

export type Parte = Pick<Condicion, 'op' | 'valores' | 'otro'>;

export interface Lectura {
  // Sin condición, la celda acepta cualquier valor.
  condicion?: Parte;
  error?: string;
  // Opciones que la lista todavía no tiene.
  nuevas?: string[];
}

const PALABRAS: Partial<Record<Operador, string>> = {
  mayorIgual: 'Desde',
  mayor: 'Más de',
  menorIgual: 'Hasta',
  menor: 'Menos de',
  igual: 'Igual a',
  distinto: 'No es',
  contiene: 'Contiene',
  empieza: 'Empieza con',
};

// Una condición dicha en una celda: 5 a 10, Desde 18, Costa, Sierra. Se puede volver a leer.
export function textoCelda(c: Condicion, d: Dato, buscar: BuscarDato): string | null {
  if (c.otro) {
    if (d.tipo !== 'numero' && d.tipo !== 'fecha') return null;
    return `${PALABRAS[c.op]} ${buscar(c.valores[0] ?? '')?.nombre ?? '…'}`;
  }
  if (!c.valores.some(Boolean)) return '…';
  if (d.tipo === 'lista') {
    const l = c.valores.join(c.valores.some((v) => v.includes(',')) ? '; ' : ', ');
    return c.op === 'ninguno' ? `No es ${l}` : l;
  }
  const v = c.valores.map((x) => (d.tipo === 'fecha' ? fechaCorta(x) : d.tipo === 'numero' ? conMiles(x) : x) || '…');
  if (c.op === 'entre') return v.join(' a ');
  return c.op === 'igual' ? v[0] : `${PALABRAS[c.op]} ${v[0]}`;
}

// Costa o Sierra, Edad hasta 11. Las opciones se entienden sin decir de qué dato son.
export function textoCorto(c: Condicion, buscar: BuscarDato): string {
  if (c.op === 'alguno') return c.valores.join(' o ');
  const d = buscar(c.dato);
  const t = d && textoCelda(c, d, buscar);
  if (!d || !t) return textoCondicion(c, buscar);
  return `${d.nombre} ${c.op === 'igual' ? t : t.charAt(0).toLowerCase() + t.slice(1)}`;
}

const TODAS = /^(-|–|—|\*|cualquiera|todos|todas|todo)?$/;

const DETRAS: [RegExp, Operador][] = [
  [/^(?:desde |de )?(.+?)(?: (?:a|o|y) mas|\+)$/, 'mayorIgual'],
  [/^(.+?) o menos$/, 'menorIgual'],
];
const DELANTE: [RegExp, Operador][] = [
  [/^(?:>=|=>|≥|desde(?: el)?|mayor o igual (?:que|a)|como minimo|minimo|a partir del?) ?(.+)$/, 'mayorIgual'],
  [/^(?:<=|=<|≤|hasta(?: el)?|menor o igual (?:que|a)|como maximo|maximo) ?(.+)$/, 'menorIgual'],
  [/^(?:<>|!=|≠|no es|distinto (?:de|a)|diferente (?:de|a)) ?(.+)$/, 'distinto'],
  [/^(?:>|mas de|mayor (?:que|a)|despues del?) ?(.+)$/, 'mayor'],
  [/^(?:<|menos de|menor (?:que|a)|antes del?) ?(.+)$/, 'menor'],
  [/^(?:=|igual a|es) ?(.+)$/, 'igual'],
];
const ENTRE = /^(?:entre|desde|del?) (?:el )?(.+?) (?:hasta|al?|y) (?:el )?(.+)$/;
const GUIONES = [' a ', ' al ', ' hasta ', ' - ', ' – ', '–', '-'];

function leerTramo(texto: string, d: Dato, otros: (nombre: string) => Dato | undefined): Lectura {
  // Al quitar las tildes, ≠ quedaría como =.
  const t = limpio(texto.replace(/≠/g, '<>').replace(/−/g, '-'));
  const igual = leerValor(d, t);
  if (igual) return { condicion: { op: 'igual', valores: [igual] } };
  const entre = (a: string, b: string): Lectura | null => {
    const valores = [leerValor(d, a), leerValor(d, b)];
    return valores.every(Boolean) ? { condicion: { op: 'entre', valores } } : null;
  };
  const dicho = ENTRE.exec(t);
  const tramo = dicho && entre(dicho[1], dicho[2]);
  if (tramo) return tramo;
  for (const g of GUIONES) {
    for (let i = t.indexOf(g, 1); i > 0; i = t.indexOf(g, i + 1)) {
      const l = entre(t.slice(0, i), t.slice(i + g.length));
      if (l) return l;
    }
  }
  for (const [forma, op] of [...DETRAS, ...DELANTE]) {
    const resto = forma.exec(t)?.[1];
    if (!resto) continue;
    const v = leerValor(d, resto);
    if (v) {
      if (OPERADORES[d.tipo].some((o) => o.op === op)) return { condicion: { op, valores: [v] } };
      // En las fechas, después del 5 es desde el 6.
      if (op === 'mayor') return { condicion: { op: 'mayorIgual', valores: [isoDe(diaDe(v) + 1)] } };
      if (op === 'menor') return { condicion: { op: 'menorIgual', valores: [isoDe(diaDe(v) - 1)] } };
    }
    const otro = otros(resto);
    if (otro && otro.id !== d.id && otro.tipo === d.tipo && OPERADORES_DATO[d.tipo].some((o) => o.op === op))
      return { condicion: { op, valores: [otro.id], otro: true } };
  }
  return { error: porQueNo(d, texto.trim()) };
}

// Entiende lo que se escribe en una celda o lo que viene de Excel.
export function leerCelda(texto: string, d: Dato, otros: (nombre: string) => Dato | undefined): Lectura {
  const original = texto.trim().replace(/^'/, '');
  const t = limpio(original);
  if (d.tipo === 'lista') {
    const opciones = d.opciones ?? [];
    if (!opciones.some((o) => limpio(o) === t)) {
      if (TODAS.test(t)) return {};
      const no = /^(?:no es|no|excepto|menos|tod[oa]s (?:menos|excepto)|distinto de) (.+)$/.exec(t);
      if (no) {
        const { valores, nuevas } = opcionesDe(original.slice(-no[1].length), opciones);
        if (!nuevas.length) return { condicion: { op: 'ninguno', valores } };
      }
    }
    const { valores, nuevas } = opcionesDe(original, opciones);
    if (!nuevas.length) return { condicion: { op: 'alguno', valores } };
    return { condicion: { op: 'alguno', valores }, nuevas, error: porQueNo(d, nuevas.join(', ')) };
  }
  if (TODAS.test(t)) return {};
  if (d.tipo === 'sino') {
    const v = leerValor(d, original);
    return v ? { condicion: { op: 'igual', valores: [v] } } : { error: porQueNo(d, original) };
  }
  if (d.tipo !== 'texto') return leerTramo(original, d, otros);
  for (const op of ['contiene', 'empieza', 'distinto'] as const) {
    const p = limpio(PALABRAS[op]!);
    if (t.startsWith(`${p} `)) return { condicion: { op, valores: [original.slice(p.length).trim()] } };
  }
  return { condicion: { op: 'igual', valores: [original] } };
}

// Las condiciones que ya dicen de qué dato son.
export const conDato = (i: ItemRegla): Condicion[] => i.condiciones.filter((c) => c.dato);

// En una fila cabe un ítem que pide todo a la vez y cada dato una sola vez.
export function cabeEnFila(i: ItemRegla, buscar: BuscarDato): boolean {
  const l = conDato(i);
  return (
    (i.union === 'y' || l.length < 2) &&
    new Set(l.map((c) => c.dato)).size === l.length &&
    l.every((c) => {
      const d = buscar(c.dato);
      return !!d && textoCelda(c, d, buscar) !== null;
    })
  );
}

// Cambia lo que una fila pide de un dato. Las condiciones quedan en el orden de las columnas.
export function conCondicion(i: ItemRegla, dato: string, parte: Parte | null, columnas: string[]): ItemRegla {
  const antes = i.condiciones.find((c) => c.dato === dato);
  const l = [
    ...conDato(i).filter((c) => c.dato !== dato),
    ...(parte ? [{ id: antes?.id ?? uuid(), dato, op: parte.op, valores: parte.valores, ...(parte.otro ? { otro: true } : {}) }] : []),
  ];
  return { ...i, condiciones: l.sort((a, b) => columnas.indexOf(a.dato) - columnas.indexOf(b.dato)) };
}

export const columnasDe = (items: ItemRegla[], buscar: BuscarDato): string[] => [
  ...new Set(items.filter((i) => cabeEnFila(i, buscar)).flatMap((i) => conDato(i).map((c) => c.dato))),
];

const conUnidad = (nombre: string, unidad?: string) => (unidad ? `${nombre} (${unidad})` : nombre);

// Los ítems como los vería Excel. La última fila, sin condiciones, es para los demás.
export function enHoja(c: ContenidoRegla, columnas: string[], buscar: BuscarDato): { titulos: string[]; filas: string[][] } {
  const datos = columnas.flatMap((id) => buscar(id) ?? []);
  const conMensaje = c.items.some((i) => i.mensaje);
  const sola: ContenidoRegla = { ...c, salida: { ...c.salida, unidad: '' } };
  return {
    titulos: [
      ...datos.map((d) => conUnidad(d.nombre, d.unidad)),
      conUnidad(c.salida.nombre || 'Responde', c.salida.unidad),
      ...(conMensaje ? ['Mensaje'] : []),
    ],
    filas: [
      ...c.items.map((i) => {
        const cabe = cabeEnFila(i, buscar);
        const pide = datos.map((d, k) => {
          if (!cabe) return k ? '' : textoItem(i, buscar);
          const x = i.condiciones.find((y) => y.dato === d.id);
          return (x && textoCelda(x, d, buscar)) ?? '';
        });
        return [...pide, textoToma(sola, i), ...(conMensaje ? [i.mensaje ?? ''] : [])];
      }),
      ...(textoToma(sola, c) ? [[...datos.map(() => ''), textoToma(sola, c), ...(conMensaje ? [''] : [])]] : []),
    ],
  };
}
