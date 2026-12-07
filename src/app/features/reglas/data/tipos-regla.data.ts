import { TipoRegla } from '../models/regla.model';

export const TIPOS_REGLA: { id: TipoRegla; t: string; ejemplo: string; icono: string }[] = [
  { id: 'tabla', t: 'Depende de cada caso', ejemplo: 'Quién puede postular, qué alimento corresponde', icono: 'ramas' },
  { id: 'formula', t: 'Se calcula', ejemplo: 'Kilos por entregar, penalidad, monto por pagar', icono: 'calculadora' },
  { id: 'parametro', t: 'Un valor para todos', ejemplo: 'Un plazo o un límite que usan otras reglas', icono: 'ajustes' },
];

export const nombreTipoRegla = (t: TipoRegla) => TIPOS_REGLA.find((x) => x.id === t)?.t ?? t;
