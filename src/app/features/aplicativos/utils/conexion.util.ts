import { sinTildes } from '@shared/utils/texto.util';
import { DatosConexion } from '../models/conexion.model';
import { CuentaServicio } from '../models/cuenta-servicio.model';

type Permiso = Pick<CuentaServicio, 'destino' | 'datos' | 'envia'>;

const codigo = (t: string) =>
  sinTildes(t.trim())
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function alcanceConexion(d: Pick<DatosConexion, 'destino' | 'datos' | 'envia'>): string[] {
  return d.datos.map((x) => `${codigo(d.destino)}.${codigo(x)}:${d.envia ? 'escribir' : 'leer'}`);
}

export function cambiaPermiso(a: Permiso, b: Permiso): boolean {
  return a.destino !== b.destino || (a.datos ?? []).join('|') !== (b.datos ?? []).join('|') || !!a.envia !== !!b.envia;
}

export function textoConexion(c: Permiso & Pick<CuentaServicio, 'rotarDias'>): string {
  return `${c.destino} · ${(c.datos ?? []).join(', ')} · ${c.envia ? 'lee y envía' : 'solo lee'} · clave cada ${c.rotarDias} días`;
}
