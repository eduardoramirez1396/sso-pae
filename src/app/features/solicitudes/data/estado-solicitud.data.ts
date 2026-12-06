import { Tono } from '@shared/models/tono.model';
import { EstadoSolicitud } from '../models/solicitud.model';

export const ESTADO_SOLICITUD: Record<EstadoSolicitud, [string, Tono]> = {
  pendiente: ['Pendiente', 'info'],
  aprobada: ['Aprobada', 'ok'],
  rechazada: ['Rechazada', 'peligro'],
  cancelada: ['Cancelada', 'neutra'],
};
