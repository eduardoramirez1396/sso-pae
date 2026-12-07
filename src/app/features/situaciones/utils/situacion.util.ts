import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { fechaCorta } from '@features/reglas/utils/valor.util';
import { Tono } from '@shared/models/tono.model';
import { Activacion, Situacion } from '../models/situacion.model';

export type EstadoActivacion = 'activa' | 'programada' | 'terminada';

export function estadoActivacion(a: Activacion, hoy: string): EstadoActivacion {
  if (a.terminada || (a.hasta && a.hasta < hoy)) return 'terminada';
  return a.desde > hoy ? 'programada' : 'activa';
}

// La que rige o la que está por empezar.
export const enCurso = (s: Situacion, hoy: string): Activacion | undefined =>
  s.activaciones.find((a) => estadoActivacion(a, hoy) !== 'terminada');

export const estaActiva = (s: Situacion, hoy: string) => s.activaciones.some((a) => estadoActivacion(a, hoy) === 'activa');

export const ESTADOS: Record<EstadoActivacion, { t: string; tono: Tono }> = {
  activa: { t: 'Activa', tono: 'aviso' },
  programada: { t: 'Programada', tono: 'info' },
  terminada: { t: 'Terminó', tono: 'neutra' },
};

export const textoAmbitos = (a: Activacion) => (a.ambitos.includes(AMBITO_NACIONAL) ? 'todo el país' : a.ambitos.join(', '));

export function textoPeriodo(a: Activacion): string {
  const fin = a.terminada ? new Date(a.terminada.t).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const hasta = fin || (a.hasta ? fechaCorta(a.hasta) : '');
  return `Desde el ${fechaCorta(a.desde)}${hasta ? ` hasta el ${hasta}` : ', sin fecha de fin'}`;
}
