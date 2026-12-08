import { diaDe, isoDe } from '@core/tiempo/fechas.util';
import { fechaCorta, limpio } from '@features/reglas/utils/valor.util';
import { REGIONES } from '../data/regiones.data';
import { DiaSaltado } from '../models/calendario.model';
import { DatosFeriado, Feriado, FeriadoEnAnio } from '../models/feriado.model';

const Y = new Intl.ListFormat('es', { type: 'conjunction' });
const MUCHOS = 4;

const SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const anioDe = (fecha: string) => Number(fecha.slice(0, 4));

// El 1 de enero de 1970 fue jueves.
const orden = (fecha: string) => (((diaDe(fecha) + 4) % 7) + 7) % 7;

export const diaSemana = (fecha: string) => SEMANA[orden(fecha)];

export const finDeSemana = (fecha: string) => orden(fecha) % 6 === 0;

export function fechasDe(f: Pick<Feriado, 'desde' | 'hasta'>): string[] {
  const n = f.hasta ? diaDe(f.hasta) - diaDe(f.desde) : 0;
  return Array.from({ length: n + 1 }, (_, k) => isoDe(diaDe(f.desde) + k));
}

// De qué región es una unidad territorial, por su nombre. UT Lima Metropolitana y Callao es de las dos.
export function regionesDe(unidad: string): string[] {
  const t = ` ${limpio(unidad)} `;
  return REGIONES.filter((r) => t.includes(` ${limpio(r)} `));
}

// Si el feriado que empezó en una fecha también cae en otra.
export const cae = (cadaAnio: boolean, suya: string, fecha: string): boolean =>
  cadaAnio ? suya.slice(4) === fecha.slice(4) && suya <= fecha : suya === fecha;

export function enAnio(f: Feriado, anio: number): FeriadoEnAnio | null {
  const pasan = anio - anioDe(f.desde);
  if (f.cadaAnio ? pasan < 0 : pasan) return null;
  const mover = (x: string) => x && `${anioDe(x) + pasan}${x.slice(4)}`;
  return { feriado: f, desde: mover(f.desde), hasta: mover(f.hasta) };
}

export const textoRegiones = (regiones: string[]) => regiones.join(', ') || 'Todo el país';

// jueves 23/07/2026; del 28/07/2026 al 29/07/2026.
export const textoFechas = (f: Pick<Feriado, 'desde' | 'hasta'>): string =>
  f.hasta ? `del ${fechaCorta(f.desde)} al ${fechaCorta(f.hasta)}` : `${diaSemana(f.desde)} ${fechaCorta(f.desde)}`;

// El primero que ya ocupa uno de esos días.
export function repetido(d: Pick<DatosFeriado, 'desde' | 'hasta' | 'cadaAnio'>, otros: Feriado[]): Feriado | undefined {
  const suyas = fechasDe(d);
  return otros.find((f) => fechasDe(f).some((x) => suyas.some((y) => cae(f.cadaAnio, x, y) || cae(d.cadaAnio, y, x))));
}

export const faltanFeriados = (anios: number[]): string => (anios.length ? `Faltan feriados de ${Y.format(anios.map(String))}` : '');

// 23/07 Día de la Fuerza Aérea, 28/07 y 29/07 Fiestas Patrias.
export function textoSaltados(l: DiaSaltado[]): string {
  const grupos: { nombre: string; fechas: string[] }[] = [];
  for (const { fecha, nombre } of l) {
    const t = fechaCorta(fecha).slice(0, 5);
    if (grupos.at(-1)?.nombre === nombre) grupos.at(-1)!.fechas.push(t);
    else grupos.push({ nombre, fechas: [t] });
  }
  const resto = grupos.length - MUCHOS;
  const dichos = grupos.slice(0, MUCHOS).map((g) => `${Y.format(g.fechas)} ${g.nombre}`);
  return dichos.join(', ') + (resto > 0 ? ` y ${resto} más` : '');
}

// En un año ya elegido: jueves 23/07; martes 28/07 y miércoles 29/07.
export function textoEnAnio(x: Pick<FeriadoEnAnio, 'desde' | 'hasta'>): string {
  const t = (f: string) => `${diaSemana(f)} ${fechaCorta(f).slice(0, 5)}`;
  return x.hasta ? `${t(x.desde)} ${diaDe(x.hasta) - diaDe(x.desde) > 1 ? 'al' : 'y'} ${t(x.hasta)}` : t(x.desde);
}
