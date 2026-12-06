import { TipoUnidadDef } from '../models/tipo-unidad.model';
import { Unidad } from '../models/unidad.model';

const SIN_SIGLA = ['DE', 'DEL', 'LA', 'LAS', 'LOS', 'Y', 'E', 'EL', 'PARA'];

export function siglaUnidad(tipo: Unidad['tipo'], nombre: string, usadas: Set<string>, tipos: TipoUnidadDef[]): string {
  const limpio = nombre
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/·\s*RUC.*$/, '')
    .replace(/^(SEDE CENTRAL\s*·|UT|CGC|EMPRESA)\s+/, '');
  const palabras = limpio.split(/[^A-Z0-9]+/).filter((w) => w && !SIN_SIGLA.includes(w));
  const letras = palabras.filter((w) => /[A-Z]/.test(w)).map((w) => w.replace(/\d+/g, ''));
  const numeros = palabras
    .flatMap((w) => w.match(/\d+/g) ?? [])
    .join('')
    .slice(0, 3);
  const sigla =
    (letras.length > 1
      ? letras
          .map((w) => w[0])
          .join('')
          .slice(0, 4)
      : (letras[0] ?? '').slice(0, 3)) + numeros;
  if (!sigla) return '';
  const pre =
    tipo === 'ut'
      ? 'UT'
      : tipo === 'cgc'
        ? 'CGC'
        : tipo === 'empresa'
          ? 'EMP'
          : tipo.startsWith('t-')
            ? (tipos.find((t) => t.id === tipo)?.codigo ?? '')
            : '';
  const base = pre ? `${pre}-${sigla}` : sigla;
  let r = base;
  for (let n = 2; usadas.has(r); n++) r = `${base}${n}`;
  return r;
}

export function ambitoDe(unidad: string): string {
  return unidad.startsWith('Sede central') ? 'Sede central' : unidad;
}
