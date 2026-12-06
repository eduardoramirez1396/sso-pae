export type TipoEvento =
  | 'ingreso'
  | 'salida'
  | 'intento_fallido'
  | 'bloqueo'
  | 'desbloqueo'
  | 'anulacion'
  | 'codigo_enviado'
  | 'acceso_aplicativo'
  | 'credencial_emitida'
  | 'credencial_rechazada'
  | 'cambio_clave'
  | 'reinicio_clave'
  | 'reinicio_factor'
  | 'datos_persona'
  | 'catalogo'
  | 'recuperacion'
  | 'alta'
  | 'suspension'
  | 'reactivacion'
  | 'baja'
  | 'politica'
  | 'aplicativo'
  | 'cuenta_servicio'
  | 'clave_firma'
  | 'delegacion'
  | 'acceso_perfil'
  | 'estructura'
  | 'cambio_perfil'
  | 'autorizacion'
  | 'acceso_denegado'
  | 'solicitud_acceso'
  | 'reporte'
  | 'unidad'
  | 'regla_acceso'
  | 'revision_accesos'
  | 'restriccion'
  | 'reemplazo'
  | 'notificaciones';

export interface Evento {
  id: string;
  t: number;
  tipo: TipoEvento;
  actor: string;
  actorSub?: string;
  sujeto?: string;
  sujetoSub?: string;
  unidad?: string;
  aplicativo?: string;
  ip?: string;
  dispositivo?: string;
  detalle: string;
  resultado: 'ok' | 'fallido' | 'denegado';
  antes?: string;
  despues?: string;
}

export type EventoNuevo = Omit<Evento, 'id' | 't'> & { t?: number };
