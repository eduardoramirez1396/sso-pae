import { diaDe, isoDe } from '@core/tiempo/fechas.util';
import { DefinicionDato } from '../models/dato.model';
import { enSingular, limpio } from './valor.util';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

const SI = ['si', 's', 'x', '1', 'verdadero', 'true'];
const NO = ['no', 'n', '0', 'falso', 'false'];

// 12,500.50 y 12.500,50 son lo mismo. En el Perú la coma separa los miles, pero 7,5 solo puede ser siete y medio.
export function numeroDe(texto: string, unidad = ''): string {
  let t = limpio(texto).replace(/^'/, '');
  const u = limpio(unidad);
  if (u === 'soles') t = t.replace(/^s\/\.?\s*/, '');
  for (const x of [u, limpio(enSingular(u))]) if (x && t.endsWith(x)) t = t.slice(0, -x.length).trim();
  t = t.replace(/(\d) (?=\d{3}\b)/g, '$1');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replaceAll(',', '');
  else if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(t)) t = t.replaceAll('.', '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(t)) t = t.replace(',', '.');
  if (!/^-?(\d+(\.\d+)?|\.\d+)$/.test(t)) return '';
  return t.replace(/^(-?)\./, '$10.').replace(/^(-?)0+(?=\d)/, '$1');
}

// 1/3/2026, 01-03-26, 1-mar-2026, 1 de marzo de 2026 y 2026-03-01.
export function fechaDe(texto: string): string {
  const t = limpio(texto).replace(/ \d{1,2}:\d{2}(:\d{2})?$/, '');
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  const dia = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(t);
  const mes = /^(\d{1,2})(?:[ /-]| de )([a-z]{3,10})\.?(?:[ /-]| del? )(\d{4}|\d{2})$/.exec(t);
  let p: (string | number)[] = [];
  if (iso) p = [iso[1], iso[2], iso[3]];
  else if (dia) p = [dia[3], dia[2], dia[1]];
  else if (mes) p = [mes[3], MESES.indexOf(mes[2].slice(0, 3).replace('sep', 'set')) + 1, mes[1]];
  if (!p.length) return '';
  const r = [String(p[0]).padStart(4, '20'), String(p[1]).padStart(2, '0'), String(p[2]).padStart(2, '0')].join('-');
  const n = diaDe(r);
  return !Number.isNaN(n) && isoDe(n) === r ? r : '';
}

// Parte un texto en opciones de la lista. Una opción puede llevar comas, así que primero se busca entera.
export function opcionesDe(texto: string, opciones: string[]): { valores: string[]; nuevas: string[] } {
  const hallar = (t: string) => opciones.find((o) => limpio(o) === limpio(t));
  const entera = hallar(texto);
  if (entera) return { valores: [entera], nuevas: [] };
  const cortes = [/[;\n|]/, /,/, /,| o | y /, /\//].map((s) =>
    texto
      .split(s)
      .map((x) => x.trim())
      .filter(Boolean),
  );
  const partes = cortes.find((l) => l.length > 1 && l.every(hallar)) ?? cortes.find((l) => l.length > 1) ?? cortes[0];
  const unicas = [...new Map(partes.map((x) => [limpio(x), x])).values()];
  return { valores: unicas.flatMap((x) => hallar(x) ?? []), nuevas: unicas.filter((x) => !hallar(x)) };
}

// El valor tal como lo guarda el motor, o nada si no corresponde.
export function leerValor(def: DefinicionDato, texto: string): string {
  if (def.tipo === 'numero') return numeroDe(texto, def.unidad);
  if (def.tipo === 'fecha') return fechaDe(texto);
  const t = limpio(texto);
  if (def.tipo === 'sino') return SI.includes(t) ? 'Sí' : NO.includes(t) ? 'No' : '';
  // En las hojas que salen de un sistema, INICIAL_SECD es Inicial SECD.
  if (def.tipo === 'lista')
    return def.opciones?.find((o) => limpio(o) === t) ?? def.opciones?.find((o) => limpio(o) === limpio(t.replaceAll('_', ' '))) ?? '';
  return texto.trim();
}

// Por qué no se pudo leer, dicho para quien lo escribió.
export function porQueNo(def: DefinicionDato, texto: string): string {
  if (def.tipo === 'numero') return `${texto} no es un número.`;
  if (def.tipo === 'fecha') return `${texto} no es una fecha.`;
  if (def.tipo === 'sino') return `${texto} no es sí ni no.`;
  return `${texto} no está en ${def.nombre}.`;
}
