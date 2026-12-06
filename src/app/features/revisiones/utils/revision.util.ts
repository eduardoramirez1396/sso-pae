import { DIA, fecha } from '@core/tiempo/fechas.util';
import { RevisionAccesos } from '../models/revision.model';

export function plazoTexto(r: RevisionAccesos, ahora: number): { t: string; tono: 'ok' | 'aviso' | 'peligro' | 'neutra' | 'info' } {
  if (r.estado === 'cerrada') return { t: `Cerrada el ${fecha(r.cerrada)}`, tono: 'neutra' };
  const d = Math.ceil((r.limite - ahora) / DIA);
  if (d < 0) return { t: `Plazo vencido el ${fecha(r.limite)}`, tono: 'peligro' };
  if (d <= 3) return { t: `Vence en ${d} ${d === 1 ? 'día' : 'días'}`, tono: 'aviso' };
  return { t: `Vence el ${fecha(r.limite)} (en ${d} días)`, tono: 'info' };
}
