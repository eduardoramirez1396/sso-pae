import { Tono } from '@shared/models/tono.model';
import { Regla, VersionRegla } from '../models/regla.model';
import { fechaCorta } from './valor.util';

export const enUso = (r: Regla) => r.versiones.filter((v) => !v.descartada);

export const ultima = (r: Regla): VersionRegla => enUso(r).at(-1)!;

// Rige la última publicada cuya fecha de inicio ya llegó. Si venció, no vuelve la anterior.
export function regia(r: Regla, dia: string): VersionRegla | undefined {
  const v = enUso(r)
    .filter((x) => x.estado === 'publicada' && x.contenido.desde <= dia)
    .at(-1);
  return v && (!v.contenido.hasta || v.contenido.hasta >= dia) ? v : undefined;
}

export const vigente = regia;

export const publicadaAntes = (r: Regla, n: number): VersionRegla | undefined =>
  enUso(r)
    .filter((v) => v.n < n && v.estado === 'publicada')
    .at(-1);

export function principal(r: Regla, hoy: string): VersionRegla {
  return vigente(r, hoy) ?? ultima(r);
}

export interface EstadoVisible {
  t: string;
  tono: Tono;
}

export function estadoVersion(r: Regla, v: VersionRegla, hoy: string): EstadoVisible {
  if (v.descartada) return { t: 'Descartada', tono: 'neutra' };
  if (v.estado === 'borrador') return v.pedida ? { t: 'Por aprobar', tono: 'aviso' } : { t: 'Borrador', tono: 'neutra' };
  if (v.estado === 'aprobada') return { t: 'Aprobada', tono: 'info' };
  if (vigente(r, hoy) === v) return { t: 'Publicada', tono: 'ok' };
  if (v.contenido.desde > hoy) return { t: `Publicada, rige desde el ${fechaCorta(v.contenido.desde)}`, tono: 'info' };
  const despues = enUso(r).some((x) => x.n > v.n && x.estado === 'publicada' && x.contenido.desde <= hoy);
  return despues ? { t: 'Anterior', tono: 'neutra' } : { t: 'Vencida', tono: 'peligro' };
}

export function estadoRegla(r: Regla, hoy: string): EstadoVisible {
  return r.activa ? estadoVersion(r, ultima(r), hoy) : { t: 'Desactivada', tono: 'peligro' };
}
