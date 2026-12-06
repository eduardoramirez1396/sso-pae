export type EstadoSolicitud = 'pendiente' | 'aprobada' | 'rechazada' | 'cancelada';

export interface SolicitudAcceso {
  id: string;
  sub: string;
  solicitante: string;
  perfil: string;
  ambito: string;
  justificacion: string;
  estado: EstadoSolicitud;
  creada: number;
  decididaPor?: string;
  decididaPorSub?: string;
  decidida?: number;
  comentario?: string;
  asignacion?: string;
}
