import { diaDe, isoDe } from '@core/tiempo/fechas.util';
import { Calendario } from '../models/calendario.model';
import { Feriado } from '../models/feriado.model';
import { anioDe, cae, fechasDe, finDeSemana, regionesDe } from './feriado.util';

type PorDia = Map<string, { fecha: string; feriado: Feriado }[]>;

export interface Indice {
  // Por mes y día, para no recorrer toda la lista en cada fecha.
  dias: PorDia;
  completos: Set<number>;
}

// Semana Santa y los días no laborables cambian cada año: si no hay ninguno, ese año falta cargarlo.
export const anioCompleto = (l: Feriado[], anio: number): boolean =>
  l.some((f) => !f.cadaAnio && !f.regiones.length && anioDe(f.desde) === anio);

export function indice(l: Feriado[]): Indice {
  const dias: PorDia = new Map();
  for (const feriado of l)
    for (const fecha of fechasDe(feriado)) {
      const k = fecha.slice(5);
      dias.set(k, [...(dias.get(k) ?? []), { fecha, feriado }]);
    }
  const anios = new Set(l.map((f) => anioDe(f.desde)));
  return { dias, completos: new Set([...anios].filter((a) => anioCompleto(l, a))) };
}

// Sin unidad territorial solo se cuentan los feriados de todo el país.
export function calendarioDe({ dias, completos }: Indice, unidad: string): Calendario {
  const regiones = regionesDe(unidad);
  const saltados = new Map<string, string>();
  const incompletos = new Set<number>();
  return {
    habil: (fecha) => {
      const anio = anioDe(fecha);
      if (!completos.has(anio)) incompletos.add(anio);
      if (finDeSemana(fecha)) return false;
      const f = dias.get(fecha.slice(5))?.find((x) => cae(x.feriado.cadaAnio, x.fecha, fecha) && esDe(x.feriado, regiones))?.feriado;
      if (f) saltados.set(fecha, f.nombre);
      return !f;
    },
    get saltados() {
      return [...saltados].map(([fecha, nombre]) => ({ fecha, nombre })).sort((a, b) => a.fecha.localeCompare(b.fecha));
    },
    get incompletos() {
      return [...incompletos].sort();
    },
  };
}

export const esDe = (f: Feriado, regiones: string[]): boolean => !f.regiones.length || f.regiones.some((r) => regiones.includes(r));

// Se empieza a contar al día siguiente. Con un número negativo se cuenta hacia atrás.
export function sumarHabiles(fecha: string, n: number, c: Calendario): string {
  let d = diaDe(fecha);
  for (let faltan = Math.abs(n); faltan > 0;) {
    d += Math.sign(n);
    if (c.habil(isoDe(d))) faltan--;
  }
  return isoDe(d);
}

// Los que hay que sumarle a la primera fecha para llegar a la segunda.
export function habilesEntre(desde: string, hasta: string, c: Calendario): number {
  const fin = diaDe(hasta);
  const paso = Math.sign(fin - diaDe(desde));
  let n = 0;
  for (let d = diaDe(desde); d !== fin;) {
    d += paso;
    if (c.habil(isoDe(d))) n += paso;
  }
  return n;
}
