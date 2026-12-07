import { uuid } from '@core/cripto/aleatorio.util';
import { Formula, Operacion, PasoFormula } from '../models/formula.model';
import { Condicion, ItemRegla } from '../models/regla.model';

export const condicionNueva = (): Condicion => ({ id: uuid(), dato: '', op: 'igual', valores: [] });

export const itemNuevo = (): ItemRegla => ({ id: uuid(), union: 'y', condiciones: [condicionNueva()], valor: '' });

export const pasoNuevo = (op: Operacion): PasoFormula => ({ id: uuid(), op, dato: '', numero: '' });

export const formulaNueva = (nombre = '', unidad = ''): Formula => ({
  id: uuid(),
  nombre,
  unidad,
  decimales: 2,
  pasos: [pasoNuevo('mas'), pasoNuevo('por')],
});
