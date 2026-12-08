import { IDEAS_GENERALES, IDEAS_POR_TEMA } from '../data/ideas-regla.data';
import { IdeaRegla } from '../models/idea.model';
import { TipoRegla } from '../models/regla.model';
import { limpio } from './valor.util';

const MAXIMO = 3;

// Antes de escribir el nombre: reglas que suelen faltar en un proceso como este.
export function ideasNuevas(tema: string, existentes: string[]): IdeaRegla[] {
  const t = limpio(tema);
  const ya = existentes.map(limpio);
  const suyas = IDEAS_POR_TEMA.map((x) => ({ ...x, puntos: x.temas.filter((p) => t.includes(p)).length }))
    .filter((x) => x.puntos)
    .sort((a, b) => b.puntos - a.puntos)
    .flatMap((x) => x.ideas);
  return [...suyas, ...IDEAS_GENERALES].filter((x) => !ya.includes(limpio(x.nombre))).slice(0, MAXIMO);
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

// Con el nombre escrito: las tres formas en que podría decidir, primero la más probable.
export function ideasPara(nombre: string): IdeaRegla[] {
  const n = nombre.trim().replace(/\s+/g, ' ');
  const q = conArticulo(n);
  const pregunta = /^(quien|que|cual|cuando|como|donde|si|a)/.test(limpio(n)) && !/^(el|la|los|las) /.test(q);
  const primero = PISTAS.find((p) => p.si.test(limpio(n)))?.tipo ?? 'tabla';
  const tipos: TipoRegla[] = [primero, ...(['tabla', 'formula', 'parametro'] as const).filter((t) => t !== primero)];
  // "Calcula quién puede postular" no se dice.
  return tipos.filter((t) => !pregunta || t === 'tabla').map((tipo) => ({ tipo, para: FRASES[tipo](q) }));
}
