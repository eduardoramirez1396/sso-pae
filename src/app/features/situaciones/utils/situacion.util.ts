import { LUGAR } from '@features/alcances/data/alcances.data';
import { FrasesAlcance } from '@features/alcances/models/alcance.model';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { fechaCorta, limpio } from '@features/reglas/utils/valor.util';
import { Tono } from '@shared/models/tono.model';
import { Activacion, Situacion } from '../models/situacion.model';

export type EstadoActivacion = 'activa' | 'programada' | 'terminada';

export function estadoActivacion(a: Activacion, hoy: string): EstadoActivacion {
  if (a.terminada || (a.hasta && a.hasta < hoy)) return 'terminada';
  return a.desde > hoy ? 'programada' : 'activa';
}

// Las que rigen y las que están por empezar.
export const enCurso = (s: Situacion, hoy: string): Activacion[] => s.activaciones.filter((a) => estadoActivacion(a, hoy) !== 'terminada');

export const activasDe = (s: Situacion, hoy: string): Activacion[] => s.activaciones.filter((a) => estadoActivacion(a, hoy) === 'activa');

export const cubre = (alcance: string, ambitos: string[], donde: string): boolean =>
  (alcance === LUGAR && ambitos.includes(AMBITO_NACIONAL)) || (!!donde && ambitos.some((x) => limpio(x) === limpio(donde)));

export const ESTADOS: Record<EstadoActivacion, { t: string; tono: Tono }> = {
  activa: { t: 'Activa', tono: 'aviso' },
  programada: { t: 'Programada', tono: 'info' },
  terminada: { t: 'Terminó', tono: 'neutra' },
};

const MUCHOS = 4;

// En UT Piura; en los lotes L-1, L-2; con el proveedor P-1.
export function textoDonde(def: FrasesAlcance & { id: string }, ambitos: string[]): string {
  if (def.id === LUGAR && ambitos.includes(AMBITO_NACIONAL)) return 'en todo el país';
  const resto = ambitos.length - MUCHOS;
  return (ambitos.length > 1 ? def.varios : def.uno) + ambitos.slice(0, MUCHOS).join(', ') + (resto > 0 ? ` y ${resto} más` : '');
}

export const dondeActivas = (def: FrasesAlcance & { id: string }, l: Activacion[]): string =>
  textoDonde(def, [...new Set(l.flatMap((a) => a.ambitos))]);

export const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function textoPeriodo(a: Activacion): string {
  const fin = a.terminada ? new Date(a.terminada.t).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const hasta = fin || (a.hasta ? fechaCorta(a.hasta) : '');
  return `Desde el ${fechaCorta(a.desde)}${hasta ? ` hasta el ${hasta}` : ', sin fecha de fin'}`;
}

// Por su nombre, por lo que explica o por a qué le pasa. Las que lo dicen en el nombre van primero.
export function buscarSituaciones(l: Situacion[], texto: string, aQue: (alcance: string) => string): Situacion[] {
  const dichas = limpio(texto).split(' ').filter(Boolean);
  if (!dichas.length) return l;
  const dice = (t: string) => dichas.every((p) => limpio(t).includes(p));
  return l
    .filter((s) => dice(`${s.nombre} ${s.descripcion} ${aQue(s.alcance)}`))
    .sort((a, b) => Number(dice(b.nombre)) - Number(dice(a.nombre)));
}
