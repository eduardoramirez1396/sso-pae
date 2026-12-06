import { Modo } from './dar-acceso.model';

export const MOTIVOS_ACCESO = [
  'Nuevo aplicativo: acceso inicial para el personal que lo usará en su trabajo diario.',
  'Inicio de la campaña de supervisión: las UT necesitan registrar sus visitas a planta.',
  'Pedido por memorándum de la jefatura de la unidad.',
  'Reemplazo temporal por vacaciones o licencia del titular.',
  'Apoyo temporal por alta carga de trabajo durante el cierre de mes.',
  'Capacitación en el uso del aplicativo antes de su salida a producción.',
  'Cambio de funciones aprobado por su jefatura.',
  'Auditoría o revisión: acceso solo de consulta por un tiempo limitado.',
  'Implementación por etapas: primero las unidades territoriales, luego la sede.',
];

export const MODOS_ACCESO: readonly Modo[] = ['grupo', 'varias', 'una'];
