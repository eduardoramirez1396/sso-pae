import { SEXOS, TIPOS_DOCUMENTO } from '../data/persona.data';
import { Identidad, Sexo } from '../models/identidad.model';
import { DatosPersona } from '../models/persona.model';

const espacios = (t: string) => (t ?? '').trim().replace(/\s+/g, ' ');

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'di', 'van', 'von']);

export function tituloNombre(t: string): string {
  return espacios(t)
    .toLocaleLowerCase('es')
    .split(' ')
    .map((p, i) =>
      i > 0 && PARTICULAS.has(p) ? p : p.replace(/(^|[-'])(\p{L})/gu, (_m, a: string, l: string) => a + l.toLocaleUpperCase('es')),
    )
    .join(' ');
}

export function nombreCompleto(d: Pick<DatosPersona, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno'>): string {
  return [d.nombres, d.apellidoPaterno, d.apellidoMaterno].map(espacios).filter(Boolean).join(' ');
}

export function documentoTexto(i: Pick<Identidad, 'tipoDocumento' | 'numeroDocumento'>): string {
  if (!i.numeroDocumento) return '';
  return `${TIPOS_DOCUMENTO.find((t) => t.id === i.tipoDocumento)?.corto ?? i.tipoDocumento ?? ''} ${i.numeroDocumento}`.trim();
}

export const textoSexo = (s?: Sexo | '') => SEXOS.find((x) => x.id === s)?.nombre ?? '';

export const celularTexto = (c?: string) => (c && c.length === 9 ? `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6)}` : (c ?? ''));

export function separarNombre(texto: string): Pick<DatosPersona, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno'> {
  const p = espacios(texto).split(' ').filter(Boolean);
  if (p.length >= 3) return { nombres: p.slice(0, -2).join(' '), apellidoPaterno: p[p.length - 2], apellidoMaterno: p[p.length - 1] };
  return { nombres: p[0] ?? '', apellidoPaterno: p[1] ?? '', apellidoMaterno: '' };
}

export function sugerirUsuario(
  d: Pick<DatosPersona, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno'>,
  existe: (u: string) => boolean,
): string {
  const partes = (t: string) =>
    (t ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z\s]/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  const [n1 = '', n2 = ''] = partes(d.nombres);
  const paterno = partes(d.apellidoPaterno).join('');
  const materno = partes(d.apellidoMaterno)[0] ?? '';
  if (!n1 || !paterno) return '';
  const base = n1[0] + paterno;
  const candidatos = [
    base,
    n2 ? n1[0] + n2[0] + paterno : n1.slice(0, 2) + paterno,
    ...(n2 ? [n1.slice(0, 2) + paterno] : []),
    ...(materno ? [base + materno[0]] : []),
  ];
  const libre = candidatos.find((u) => u.length >= 3 && !existe(u));
  if (libre) return libre;
  let n = 2;
  while (existe(`${base}${n}`)) n++;
  return `${base}${n}`;
}
