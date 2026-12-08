import { Formula, Operacion } from '../models/formula.model';
import { TipoDato } from '../models/dato.model';

export interface DefOperacion {
  op: Operacion;
  t: string;
  // Lo que lleva a la derecha y lo que queda después de aplicarla.
  con: TipoDato;
  queda: TipoDato;
}

// Con un número se hacen cuentas; con una fecha se cuentan días o años.
export const OPERACIONES: Partial<Record<TipoDato, DefOperacion[]>> = {
  numero: [
    { op: 'por', t: 'por', con: 'numero', queda: 'numero' },
    { op: 'entre', t: 'entre', con: 'numero', queda: 'numero' },
    { op: 'mas', t: 'más', con: 'numero', queda: 'numero' },
    { op: 'menos', t: 'menos', con: 'numero', queda: 'numero' },
    { op: 'porciento', t: 'el % de eso', con: 'numero', queda: 'numero' },
    { op: 'tope', t: 'sin pasar de', con: 'numero', queda: 'numero' },
    { op: 'minimo', t: 'como mínimo', con: 'numero', queda: 'numero' },
  ],
  fecha: [
    { op: 'dias', t: 'días desde', con: 'fecha', queda: 'numero' },
    { op: 'habiles', t: 'días hábiles desde', con: 'fecha', queda: 'numero' },
    { op: 'anios', t: 'años desde', con: 'fecha', queda: 'numero' },
    { op: 'mas', t: 'más días', con: 'numero', queda: 'fecha' },
    { op: 'masHabiles', t: 'más días hábiles', con: 'numero', queda: 'fecha' },
    { op: 'menos', t: 'menos días', con: 'numero', queda: 'fecha' },
    { op: 'menosHabiles', t: 'menos días hábiles', con: 'numero', queda: 'fecha' },
  ],
};

const HABILES: Operacion[] = ['habiles', 'masHabiles', 'menosHabiles'];

export const conHabiles = (f: Formula): boolean => f.pasos.some((p, k) => k > 0 && HABILES.includes(p.op));
