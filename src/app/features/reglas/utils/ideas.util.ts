import { coincide, palabras, parecidas, porque } from '@shared/utils/palabras.util';
import { Idea, IDEAS_GENERALES, IDEAS_POR_TEMA } from '../data/ideas-regla.data';
import { IdeaRegla } from '../models/idea.model';
import { TipoRegla } from '../models/regla.model';
import { limpio } from './valor.util';

const MAXIMO = 3;
const ESCRITAS = 2;
const TODAS = IDEAS_POR_TEMA.flatMap((x) => x.ideas.map((idea) => ({ idea, temas: x.temas })));

// Las ideas y de dónde salen, para que se entienda por qué aparecen.
export interface Ideas {
  ideas: IdeaRegla[];
  porque: string;
}

// Antes de escribir el nombre: reglas que suelen faltar en un proceso como este.
export function ideasNuevas(tema: string, existentes: string[]): Ideas {
  const ya = existentes.map(limpio);
  const falta = (x: Idea) => !ya.includes(limpio(x.nombre));
  const suyas = IDEAS_POR_TEMA.map((x) => ({ ideas: x.ideas.filter(falta), ...coincide(tema, x.temas) }))
    .filter((x) => x.puntos && x.ideas.length)
    .sort((a, b) => b.puntos - a.puntos);
  const dichas = suyas.slice(0, 1).flatMap((x) => x.dichas);
  return {
    ideas: [...suyas.flatMap((x) => x.ideas), ...IDEAS_GENERALES.filter(falta)].slice(0, MAXIMO),
    porque: dichas.length ? porque(dichas, 'el proceso') : 'Suelen hacer falta en cualquier proceso',
  };
}

// Lo que dice la idea, sin lo que dicen todas, como plazo o proveedor.
const propias = (() => {
  const de = TODAS.map(({ idea }) => palabras(`${idea.nombre} ${idea.para}`).map((p) => p.limpia));
  const rara = (p: string) => p !== 'plazo' && de.filter((l) => l.some((x) => parecidas(x, p))).length <= 2;
  return new Map(TODAS.map(({ idea }, k) => [idea, de[k].filter(rara)]));
})();

// Con el nombre escrito: primero las que hablan de lo mismo y después las formas en que podría decidir.
export function ideasDe(nombre: string, tema: string, existentes: string[]): Ideas {
  const ya = existentes.map(limpio);
  const halladas = TODAS.map(({ idea, temas }) => {
    const dice = coincide(nombre, propias.get(idea)!);
    const trata = coincide(nombre, temas);
    const cerca = coincide(tema, temas).puntos ? 0.25 : 0;
    return { idea, puntos: dice.puntos + trata.puntos / 2, cerca, dichas: [...trata.dichas, ...dice.dichas] };
  })
    .filter((x) => x.puntos && !ya.includes(limpio(x.idea.nombre)))
    .sort((a, b) => b.puntos + b.cerca - a.puntos - a.cerca)
    .slice(0, ESCRITAS);
  const escritas = halladas.map(({ idea }) => (limpio(idea.nombre) === limpio(nombre) ? { ...idea, nombre: undefined } : idea));
  const dichas = halladas.flatMap((x) => x.dichas);
  return {
    ideas: [...escritas, ...ideasPara(nombre)].slice(0, MAXIMO),
    porque: dichas.length ? porque(dichas) : 'Formas de decidirlo',
  };
}

const FEMENINAS = /(a|razon|imagen|cion|sion|dad|tud|umbre)$/;
const MASCULINAS = /^(dia|mapa|problema|sistema|programa|tema)$/;

function conArticulo(nombre: string): string {
  const n = nombre.charAt(0).toLocaleLowerCase('es') + nombre.slice(1);
  const primera = limpio(n).split(' ')[0];
  if (/^(el|la|los|las|un|una|si|que|quien|quienes|cual|cuanto|cuantos|cuanta|cuantas|cuando|como|donde|a|en|de)$/.test(primera)) return n;
  const plural = primera.length > 3 && primera.endsWith('s');
  const base = plural ? primera.replace(/(?<=[^aeiou])es$|s$/, '') : primera;
  const ella = FEMENINAS.test(base) && !MASCULINAS.test(base);
  return `${plural ? (ella ? 'las' : 'los') : ella ? 'la' : 'el'} ${n}`;
}

// Qué suele hacer una regla que empieza con esas palabras.
const PISTAS: { si: RegExp; tipo: TipoRegla }[] = [
  { si: /^(plazo|dias|horas|minutos|tope|limite|maximo|minimo|intentos|nota minima|edad minima)\b/, tipo: 'parametro' },
  { si: /^(monto|total|puntaje|kilos|costo|suma|promedio|descuento|porcentaje|saldo)\b/, tipo: 'formula' },
];

const FRASES: Record<TipoRegla, (q: string) => string> = {
  tabla: (q) => `Decide ${q}, según cada caso.`,
  formula: (q) => `Calcula ${q} con los datos de cada caso.`,
  parametro: (q) => `Fija ${q}, igual para todos.`,
};

// Las tres formas en que podría decidir, primero la más probable.
export function ideasPara(nombre: string): IdeaRegla[] {
  const n = nombre.trim().replace(/\s+/g, ' ');
  const q = conArticulo(n);
  const pregunta = /^(quien|que|cual|cuando|como|donde|si|a)/.test(limpio(n)) && !/^(el|la|los|las) /.test(q);
  const primero = PISTAS.find((p) => p.si.test(limpio(n)))?.tipo ?? 'tabla';
  const tipos: TipoRegla[] = [primero, ...(['tabla', 'formula', 'parametro'] as const).filter((t) => t !== primero)];
  // "Calcula quién puede postular" no se dice.
  return tipos.filter((t) => !pregunta || t === 'tabla').map((tipo) => ({ tipo, para: FRASES[tipo](q) }));
}
