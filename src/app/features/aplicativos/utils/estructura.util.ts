import { ModuloApp } from '../models/estructura.model';

export function rutasDe(mods: ModuloApp[]): string[] {
  return mods.flatMap((m) => m.opciones.flatMap((o) => o.acciones.map((a) => `${m.codigo}/${o.codigo}/${a.codigo}`)));
}

export function codigoDe(nombre: string, usados: Set<string>): string {
  const palabras = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .split(' ')
    .filter((p) => p.length > 2);
  let base = (palabras.length > 1 ? palabras.map((p) => p[0]).join('') : (palabras[0] ?? 'NUEVO')).slice(0, palabras.length > 1 ? 4 : 3);
  if (base.length < 2) base = (base + 'X').slice(0, 2);
  let c = base;
  for (let n = 2; usados.has(c); n++) c = `${base.slice(0, 6)}${n}`;
  return c;
}
