export type EventoAviso = 'solicitud_nueva' | 'solicitud_resultado' | 'alta_pendiente' | 'revision' | 'reemplazo';

export interface CanalAviso {
  sistema: boolean;
  correo: boolean;
}
