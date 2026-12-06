import { Permiso } from '@features/permisos/models/permiso.model';
import { ItemNav } from './navegacion.model';

export function visible(i: ItemNav, p: Set<Permiso>): ItemNav | null {
  if (!i.permiso || p.has(i.permiso)) return i;
  return i.alterno && p.has(i.alterno.permiso) ? { ...i, url: i.alterno.url } : null;
}

export function coincide(i: ItemNav, ruta: string): boolean {
  if (i.exacto) return ruta === i.url;
  return [i.url, ...(i.tambien ?? []), ...(i.alterno ? [i.alterno.url] : [])].some((u) => ruta === u || ruta.startsWith(u + '/'));
}
