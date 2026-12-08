import { TipoRegla } from '../models/regla.model';

// uno: un nombre de ejemplo, para donde no entra la explicación.
export const TIPOS_REGLA: { id: TipoRegla; t: string; uno: string; responde: string; ejemplo: string; icono: string }[] = [
  {
    id: 'tabla',
    t: 'Depende de cada caso',
    uno: 'Quién puede postular',
    responde: 'Tipo de alimento',
    ejemplo: 'Quién puede postular, qué alimento corresponde',
    icono: 'ramas',
  },
  {
    id: 'formula',
    t: 'Se calcula',
    uno: 'Kilos por entregar',
    responde: 'Kilos por entregar',
    ejemplo: 'Kilos por entregar, penalidad, monto por pagar',
    icono: 'calculadora',
  },
  {
    id: 'parametro',
    t: 'Un valor para todos',
    uno: 'Plazo para atender',
    responde: 'Plazo para atender',
    ejemplo: 'Un plazo o un límite que usan otras reglas',
    icono: 'ajustes',
  },
];

export const nombreTipoRegla = (t: TipoRegla) => TIPOS_REGLA.find((x) => x.id === t)?.t ?? t;
