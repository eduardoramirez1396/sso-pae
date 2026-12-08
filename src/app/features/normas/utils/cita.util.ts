import { palabras } from '@shared/utils/palabras.util';
import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';
import { TIPOS_NORMA } from '../data/tipos-norma.data';
import { DatosNorma, Norma } from '../models/norma.model';

type Identidad = Pick<DatosNorma, 'tipo' | 'numero' | 'nombre'>;

// El punto y coma separa una norma de otra en el sustento.
const sinSeparador = (t: string) => t.replace(/;/g, ',');
const numeroLimpio = (t: string) =>
  sinSeparador(t.trim().replace(/^(n\.?\s*[°ºo]?\.?|nro\.?|num\.?)\s*(?=\d)/i, '')).toLocaleUpperCase('es');

export const corta = (n: Identidad): string => (n.numero ? `${n.tipo} N.° ${n.numero}` : n.nombre);
export const cita = (n: Identidad): string => (n.numero ? [corta(n), n.nombre].filter(Boolean).join(', ') : n.nombre);

export const ordenada = <T extends Identidad>(n: T): T => ({
  ...n,
  tipo: textoCatalogo(sinSeparador(n.tipo)),
  numero: numeroLimpio(n.numero),
  nombre: textoCatalogo(sinSeparador(n.nombre)).replace(/\.$/, ''),
});

export const numerada = (tipo: string): boolean => TIPOS_NORMA.find((t) => t.t === tipo)?.numerada ?? false;

export function errorNorma(n: Identidad, otras: Norma[]): string {
  const x = ordenada(n);
  if (!x.tipo) return 'Elige qué tipo de norma es.';
  if (!/\d/.test(x.numero) && (x.numero || numerada(x.tipo))) return 'Escribe su número.';
  if (x.nombre.length < 5) return 'Escribe su nombre.';
  const clave = (y: Identidad) => sinTildes(corta(ordenada(y)));
  const repetida = otras.find((o) => clave(o) === clave(x));
  return repetida ? `Ya está en el catálogo: ${cita(repetida)}.` : '';
}

// Separa lo que alguien escribió de corrido: DS 005-2026-MIDIS, Traslado de alimentos.
export function leerCita(texto: string): Identidad {
  const t = texto.trim().replace(/\s+/g, ' ');
  const l = sinTildes(t);
  const inicios = TIPOS_NORMA.flatMap((x) => [x.t, ...(x.siglas ?? [])].map((s) => ({ tipo: x.t, s: sinTildes(s) })));
  const hallado = inicios.sort((a, b) => b.s.length - a.s.length).find((x) => l.startsWith(`${x.s} `) || l === x.s);
  const resto = hallado ? t.slice(hallado.s.length).trim() : t;
  const numero = resto.match(/^(?:n\.?\s*[°ºo]\.?|nro\.?)?\s*(\d[\w./-]*)/i);
  // Sin número, el tipo es parte del nombre: Manual de compras.
  if (!numero) return { tipo: hallado?.tipo ?? '', numero: '', nombre: hallado && numerada(hallado.tipo) ? resto : t };
  const nombre = resto.slice(numero[0].length).replace(/^[\s,.:-]+/, '');
  return ordenada({ tipo: hallado?.tipo ?? '', numero: numero[1].replace(/[.,]$/, ''), nombre });
}

const DE_TODAS =
  /^(guia|ley|decreto|supremo|legislativo|resolucion|reglamento|norma|directiva|manual|procedimiento|nacional|general|aprueba)/;

// Para que una norma nueva se sugiera sola, sin tener que pensar con qué.
export const palabrasDe = (nombre: string): string[] =>
  [
    ...new Set(
      palabras(nombre)
        .filter((p) => p.limpia.length > 3 && !DE_TODAS.test(p.limpia))
        .map((p) => p.dicha),
    ),
  ].slice(0, 6);
