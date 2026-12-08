import { Cambio } from '@core/auditoria/evento.model';
import { nombreTipoRegla } from '../data/tipos-regla.data';
import { DefinicionDato } from '../models/dato.model';
import { Formula } from '../models/formula.model';
import { ContenidoRegla, ItemRegla } from '../models/regla.model';
import { BuscarDato, buscarEn, Fuente } from './contexto.util';
import { textoCondicion, textoFormula, textoItem, textoToma } from './describir.util';
import { fechaCorta } from './valor.util';

export type Diferencia = Cambio;

export const EL_DIA = 'El día en que se consulta';

const textoSalida = (d: DefinicionDato) =>
  [d.nombre, d.unidad, d.opciones?.join(', '), d.varias ? 'varias a la vez' : ''].filter(Boolean).join(' · ');

const toma = (c: ContenidoRegla, i: ItemRegla) =>
  [`responde ${textoToma(c, i) || 'nada'}`, ...(i.mensaje ? [`dice: ${i.mensaje}`] : [])].join(', ');

// Del mismo ítem, solo las condiciones y el valor que cambiaron.
function cambioItem(i: ItemRegla, j: ItemRegla, tomas: [string, string], buscar: [BuscarDato, BuscarDato]): [string, string] {
  const [a, b] = [i, j].map((x, k) => x.condiciones.map((c) => textoCondicion(c, buscar[k])));
  const partes = (l: string[], otras: string[], t: string) =>
    [...l.filter((x) => !otras.includes(x)), ...(tomas[0] === tomas[1] ? [] : [t])].join(' y ') || 'sin esa condición';
  const [antes, ahora] = [partes(a, b, tomas[0]), partes(b, a, tomas[1])];
  return antes === ahora ? ['', ''] : [antes, ahora];
}

export function diferencias(a: ContenidoRegla, b: ContenidoRegla, fuente: Fuente, sistema: (id: string) => string): Diferencia[] {
  const l: Diferencia[] = [];
  const [enA, enB] = [a, b].map((c) => buscarEn(c.formulas, fuente)) as [BuscarDato, BuscarDato];
  const comparar = (campo: string, antes: string, ahora: string) => {
    if (antes !== ahora) l.push({ campo, antes: antes || 'vacío', ahora: ahora || 'vacío' });
  };
  const fechaO = (f: string, si: string) => (f ? fechaCorta(f) : si);
  comparar('Nombre', a.nombre, b.nombre);
  comparar('Para qué sirve', a.descripcion, b.descripcion);
  comparar('Categoría', a.categoria, b.categoria);
  comparar('Sistema', a.sistemas.map(sistema).join(', '), b.sistemas.map(sistema).join(', '));
  comparar('Tipo', nombreTipoRegla(a.tipo), nombreTipoRegla(b.tipo));
  comparar('Qué responde', textoSalida(a.salida), textoSalida(b.salida));

  const formulas = (c: ContenidoRegla) => (c.tipo === 'parametro' ? [] : c.formulas);
  const textoF = (f: Formula | undefined, buscar: BuscarDato) =>
    f ? `${textoFormula(f, buscar)}${f.unidad ? `, en ${f.unidad}` : ''}${f.decimales === 2 ? '' : `, ${f.decimales} decimales`}` : '';
  for (const id of new Set([...formulas(a), ...formulas(b)].map((f) => f.id))) {
    const [f, g] = [formulas(a).find((x) => x.id === id), formulas(b).find((x) => x.id === id)];
    const nombre = f && g && f.nombre !== g.nombre ? `${f.nombre}, ahora ${g.nombre}` : (g ?? f)!.nombre || 'sin nombre';
    comparar(`Fórmula ${nombre}`, textoF(f, enA) || 'no estaba', textoF(g, enB) || 'se quitó');
  }

  const items = (c: ContenidoRegla) => (c.tipo === 'tabla' ? c.items : []);
  const linea = (c: ContenidoRegla, i: ItemRegla, buscar: BuscarDato) => `${textoItem(i, buscar)} → ${toma(c, i)}`;
  // Cada ítem se compara con él mismo, aunque otro nuevo lo haya corrido de lugar.
  items(a).forEach((i, k) => {
    if (!items(b).some((x) => x.id === i.id)) comparar(`Ítem ${k + 1} de antes`, linea(a, i, enA), 'se quitó');
  });
  items(b).forEach((j, k) => {
    const i = items(a).find((x) => x.id === j.id);
    if (!i) return comparar(`Ítem ${k + 1}, nuevo`, 'no estaba', linea(b, j, enB));
    const misma = i.union === j.union || Math.max(i.condiciones.length, j.condiciones.length) === 1;
    const [antes, ahora] = misma ? cambioItem(i, j, [toma(a, i), toma(b, j)], [enA, enB]) : [linea(a, i, enA), linea(b, j, enB)];
    comparar(`Ítem ${k + 1}`, antes, ahora);
  });
  // Manda el primero que se cumple, así que el orden también cuenta.
  const quedan = items(a).filter((i) => items(b).some((x) => x.id === i.id));
  const orden = (l: ItemRegla[]) =>
    l
      .map((i) => items(a).findIndex((x) => x.id === i.id) + 1)
      .filter(Boolean)
      .join(', ');
  comparar('Orden de los ítems', orden(quedan), orden(items(b)));
  comparar(b.tipo === 'tabla' ? 'Si no cumple ninguno' : 'Valor', textoToma(a, a), textoToma(b, b));
  comparar('Rige desde', fechaO(a.desde, 'al publicar'), fechaO(b.desde, 'al publicar'));
  comparar('Hasta', fechaO(a.hasta, 'sin fin'), fechaO(b.hasta, 'sin fin'));
  const manda = (c: ContenidoRegla) => (c.manda && fuente.dato(c.manda)?.nombre) || EL_DIA;
  comparar('Qué fecha manda', manda(a), manda(b));
  comparar('Ámbito', a.ambito, b.ambito);
  comparar('Dueño', a.dueno, b.dueno);
  comparar('Sustento', a.sustento, b.sustento);
  return l;
}
