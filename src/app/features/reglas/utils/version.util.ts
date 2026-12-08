import { isoLocal } from '@core/tiempo/fechas.util';
import { Tono } from '@shared/models/tono.model';
import { Regla, VersionRegla } from '../models/regla.model';
import { fechaCorta } from './valor.util';

export const enUso = (r: Regla) => r.versiones.filter((v) => !v.descartada);

export const publicadas = (r?: Regla) => (r ? enUso(r).filter((v) => v.estado === 'publicada') : []);

// La creó o la cambió, aunque después la haya tocado otra persona.
export const preparo = (v: VersionRegla, sub: string): boolean => [v.creada.sub, v.editada?.sub, ...(v.editores ?? [])].includes(sub);

export const ultima = (r: Regla): VersionRegla => enUso(r).at(-1)!;

// Rige la última publicada cuya fecha de inicio ya llegó. Si venció, no vuelve la anterior.
export function regia(r: Regla, dia: string): VersionRegla | undefined {
  const v = enUso(r)
    .filter((x) => x.estado === 'publicada' && x.contenido.desde <= dia)
    .at(-1);
  return v && (!v.contenido.hasta || v.contenido.hasta >= dia) ? v : undefined;
}

export const vigente = regia;

// Por qué ese día no respondió ninguna.
export function sinRegir(r: Regla, dia: string): string {
  const primera = publicadas(r)
    .map((v) => v.contenido.desde)
    .sort()[0];
  return primera > dia ? `Rige desde el ${fechaCorta(primera)}` : `Ninguna versión regía el ${fechaCorta(dia)}`;
}

// Las que rigieron en un día, en orden. Casi siempre es una; son más si ese mismo día se publicó otra.
export function delDia(r: Regla, dia: string): { v: VersionRegla; desde?: number; hasta?: number }[] {
  const v = regia(r, dia);
  if (!v) return [];
  const t = v.publicada?.t;
  if (!t || v.contenido.desde !== dia || isoLocal(t) !== dia) return [{ v }];
  const antes = delDia({ ...r, versiones: r.versiones.filter((x) => x.n < v.n) }, dia);
  return [...antes.map((x, k) => (k === antes.length - 1 ? { ...x, hasta: t } : x)), { v, desde: t }];
}

export const publicadaAntes = (r: Regla, n: number): VersionRegla | undefined =>
  enUso(r)
    .filter((v) => v.n < n && v.estado === 'publicada')
    .at(-1);

export function principal(r: Regla, hoy: string): VersionRegla {
  return vigente(r, hoy) ?? ultima(r);
}

export interface EstadoVisible {
  t: string;
  // Para donde no entra entero.
  corto?: string;
  tono: Tono;
}

export function estadoVersion(r: Regla, v: VersionRegla, hoy: string): EstadoVisible {
  if (v.descartada) return { t: 'Descartada', tono: 'neutra' };
  if (v.estado === 'borrador') return v.pedida ? { t: 'Por aprobar', tono: 'aviso' } : { t: 'Borrador', tono: 'neutra' };
  if (v.estado === 'aprobada') return { t: 'Aprobada', tono: 'info' };
  if (vigente(r, hoy) === v) return { t: 'Publicada', tono: 'ok' };
  if (v.contenido.desde > hoy) {
    const desde = fechaCorta(v.contenido.desde);
    return { t: `Publicada, rige desde el ${desde}`, corto: `Desde ${desde}`, tono: 'info' };
  }
  const despues = enUso(r).some((x) => x.n > v.n && x.estado === 'publicada' && x.contenido.desde <= hoy);
  return despues ? { t: 'Anterior', tono: 'neutra' } : { t: 'Vencida', tono: 'peligro' };
}

export function estadoRegla(r: Regla, hoy: string): EstadoVisible {
  return r.activa ? estadoVersion(r, ultima(r), hoy) : { t: 'Desactivada', tono: 'peligro' };
}
