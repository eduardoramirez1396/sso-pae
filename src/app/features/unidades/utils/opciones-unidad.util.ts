import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';

function grupoUnidad(u: string): string {
  if (u.startsWith('Sede central')) return 'Sede central';
  if (u.startsWith('UT')) return 'Unidades territoriales';
  if (u.startsWith('CGC')) return 'Comités de compra';
  if (u.includes('RUC')) return 'Proveedores';
  return 'Otras';
}

const ORDEN_GRUPO = ['Sede central', 'Unidades territoriales', 'Comités de compra', 'Proveedores', 'Otras'];

export function opcionesDe(valores: Iterable<string>): OpcionSelector[] {
  return [...new Set(valores)]
    .filter(Boolean)
    .sort((a, b) => ORDEN_GRUPO.indexOf(grupoUnidad(a)) - ORDEN_GRUPO.indexOf(grupoUnidad(b)) || a.localeCompare(b))
    .map((u) => ({ valor: u, etiqueta: u, grupo: grupoUnidad(u) }));
}
