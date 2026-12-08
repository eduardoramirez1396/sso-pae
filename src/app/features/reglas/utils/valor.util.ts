import { sinTildes } from '@shared/utils/texto.util';
import { DefinicionDato } from '../models/dato.model';

const MUCHOS = 20_000;
const limpios = new Map<string, string>();

// Al probar miles de casos se compara siempre lo mismo: se guarda lo ya limpiado.
export function limpio(t: string): string {
  let x = limpios.get(t);
  if (x === undefined) {
    if (limpios.size > MUCHOS) limpios.clear();
    limpios.set(t, (x = sinTildes(t.trim().replace(/\s+/g, ' '))));
  }
  return x;
}

export function aNumero(t: string): number {
  const v = t.trim();
  return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
}

// 12500.50 → 12,500.50, con los mismos decimales que trae.
export function conMiles(v: string): string {
  const n = aNumero(v);
  if (Number.isNaN(n)) return v;
  const d = v.split('.')[1]?.length ?? 0;
  return n.toLocaleString('es-PE', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: true });
}

export const fechaCorta = (iso: string) => iso.split('-').reverse().join('/');

// Varias opciones a la vez se guardan una por línea.
const SEPARA = '\n';
export const partes = (v: string): string[] => v.split(SEPARA).filter(Boolean);
export const unir = (l: string[]): string => l.join(SEPARA);

// Si alguna opción lleva coma, se separan con punto y coma.
export const juntas = (l: string[]): string => l.join(l.some((x) => x.includes(',')) ? '; ' : ', ');

export function valorValido(def: DefinicionDato, v: string): boolean {
  if (!v.trim()) return false;
  if (def.tipo === 'numero') return !Number.isNaN(aNumero(v));
  if (def.tipo === 'fecha') return /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (def.tipo === 'lista') return (def.varias ? partes(v) : [v]).every((x) => def.opciones?.includes(x));
  if (def.tipo === 'sino') return v === 'Sí' || v === 'No';
  return true;
}

// 1 día, 5 días; 1 sol, 10 soles; 1 envase, 2 envases; 1 ración, 3 raciones; 1 vez, 4 veces.
export const enSingular = (u: string) =>
  u
    .replace(/iones$/, 'ión')
    .replace(/ces$/, 'z')
    .replace(/([lnr]|[^a]s)es$|s$/, '$1');

export function textoValor(def: DefinicionDato, v: string): string {
  if (!v) return '';
  if (def.tipo === 'fecha') return fechaCorta(v);
  if (def.tipo === 'numero') return [conMiles(v), aNumero(v) === 1 ? enSingular(def.unidad ?? '') : def.unidad].filter(Boolean).join(' ');
  if (def.varias) return juntas(partes(v));
  return v;
}
