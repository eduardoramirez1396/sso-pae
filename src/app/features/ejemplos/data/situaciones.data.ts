import { DIA, isoLocal } from '@core/tiempo/fechas.util';
import { Alcance, Situacion } from '@features/situaciones/models/situacion.model';
import { APROBADOR, momento } from '../utils/armar.util';

export const NINO = 'Fenómeno de El Niño';
export const FRIAJE = 'Friaje';
export const SANITARIA = 'Emergencia sanitaria';
export const LOTE = 'Lote bloqueado';
export const PROVEEDOR = 'Proveedor suspendido';
export const SIN_CLASES = 'Suspensión de clases';

// Códigos ficticios, para ver en los casos qué pasa cuando les toca.
export const LOTE_MALO = 'L-2611-04';
export const PROVEEDOR_MALO = 'PROV-0147';

// Todavía sin reglas: cada quien decide en cuáles importan.
const PREVISTAS: [id: string, alcance: Alcance, nombre: string, descripcion: string][] = [
  ['huaico', 'lugar', 'Huaico', 'El camino queda tapado y no se puede pasar.'],
  ['bloqueo-vias', 'lugar', 'Paro o bloqueo de vías', 'No hay paso por una protesta o un paro.'],
  ['sismo', 'lugar', 'Sismo', 'Daños en caminos, almacenes o colegios.'],
  ['producto-retirado', 'lote', 'Producto retirado', 'El fabricante o la autoridad pide devolverlo.'],
  ['cadena-frio', 'lote', 'Cadena de frío rota', 'El alimento refrigerado pasó la temperatura permitida.'],
  ['vehiculo-malogrado', 'proveedor', 'Vehículo malogrado', 'El proveedor no tiene en qué repartir.'],
  ['registro-vencido', 'proveedor', 'Registro sanitario vencido', 'El proveedor no puede entregar hasta renovarlo.'],
  ['sin-agua', 'colegio', 'Colegio sin agua', 'No se puede cocinar ni lavar.'],
  ['sin-luz', 'colegio', 'Colegio sin luz', 'No funciona la refrigeración.'],
  ['mudanza', 'colegio', 'Colegio en mudanza', 'Atiende en otro local por un tiempo.'],
  ['intoxicacion', 'colegio', 'Alerta de intoxicación', 'Estudiantes con malestar después de comer.'],
];

export function situaciones(ahora: number): Situacion[] {
  const hace = (d: number) => ({ ...APROBADOR, t: momento(ahora, d) });
  return [
    {
      id: 'el-nino',
      nombre: NINO,
      alcance: 'lugar',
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
      alcance: 'lugar',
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
    {
      id: 'emergencia-sanitaria',
      nombre: SANITARIA,
      alcance: 'lugar',
      descripcion: 'Brotes o cuarentenas que cambian la atención.',
      activaciones: [],
    },
    {
      id: 'lote-bloqueado',
      nombre: LOTE,
      alcance: 'lote',
      descripcion: 'No pasó la inspección o hay una alerta de salubridad: no se recibe, no se sirve y no se paga.',
      activaciones: [
        {
          id: 'lote-2',
          ambitos: [LOTE_MALO],
          desde: isoLocal(ahora - 2 * DIA),
          hasta: '',
          sustento: 'Acta de inspección del almacén (dato ficticio).',
          activada: hace(2),
        },
        {
          id: 'lote-1',
          ambitos: ['L-2610-17'],
          desde: isoLocal(ahora - 40 * DIA),
          hasta: '',
          sustento: 'Muestra enviada al laboratorio (dato ficticio).',
          activada: hace(40),
          terminada: { ...hace(34), motivo: 'El laboratorio lo dio por apto' },
        },
      ],
    },
    {
      id: 'proveedor-suspendido',
      nombre: PROVEEDOR,
      alcance: 'proveedor',
      descripcion: 'Tiene una sanción o perdió una autorización.',
      activaciones: [
        {
          id: 'proveedor-1',
          ambitos: [PROVEEDOR_MALO],
          desde: isoLocal(ahora - 12 * DIA),
          hasta: isoLocal(ahora + 48 * DIA),
          sustento: 'Resolución de sanción (dato ficticio).',
          activada: hace(12),
        },
      ],
    },
    {
      id: 'sin-clases',
      nombre: SIN_CLASES,
      alcance: 'colegio',
      descripcion: 'El colegio no atiende por unos días y la entrega se reprograma.',
      activaciones: [],
    },
    ...PREVISTAS.map(([id, alcance, nombre, descripcion]) => ({ id, alcance, nombre, descripcion, activaciones: [] })),
  ];
}
