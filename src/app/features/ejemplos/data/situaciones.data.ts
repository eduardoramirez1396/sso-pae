import { DIA, isoLocal } from '@core/tiempo/fechas.util';
import { Situacion } from '@features/situaciones/models/situacion.model';
import { APROBADOR } from '../utils/armar.util';

export const NINO = 'Fenómeno de El Niño';
export const FRIAJE = 'Friaje';
export const SANITARIA = 'Emergencia sanitaria';

export function situaciones(ahora: number): Situacion[] {
  const hace = (d: number) => ({ ...APROBADOR, t: ahora - d * DIA });
  return [
    {
      id: 'el-nino',
      nombre: NINO,
      descripcion: 'Lluvias y huaicos que cierran caminos y retrasan las entregas.',
      activaciones: [
        {
          id: 'el-nino-1',
          ambitos: ['UT Piura'],
          desde: isoLocal(ahora - 280 * DIA),
          hasta: '',
          sustento: 'Declaratoria de emergencia por lluvias (dato ficticio).',
          activada: hace(280),
          terminada: { ...hace(215), motivo: 'Se abrieron los caminos' },
        },
      ],
    },
    {
      id: 'friaje',
      nombre: FRIAJE,
      descripcion: 'Bajas temperaturas en zonas altas.',
      activaciones: [
        {
          id: 'friaje-1',
          ambitos: ['UT Cusco', 'UT Apurímac'],
          desde: isoLocal(ahora - 170 * DIA),
          hasta: isoLocal(ahora - 110 * DIA),
          sustento: 'Aviso meteorológico de bajas temperaturas (dato ficticio).',
          activada: hace(170),
        },
      ],
    },
    { id: 'emergencia-sanitaria', nombre: SANITARIA, descripcion: 'Brotes o cuarentenas que cambian la atención.', activaciones: [] },
  ];
}
