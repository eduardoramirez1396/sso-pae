export type EstadoSesion = 'activa' | 'cerrada' | 'anulada' | 'vencida';

export interface Sesion {
  sid: string;
  sub: string;
  inicio: number;
  ultimaActividad: number;
  venceMax: number;
  inactividadMin: number;
  amr: string[];
  dispositivo: string;
  tipoDispositivo: 'escritorio' | 'movil' | 'campo';
  ip: string;
  navegador: string;
  estado: EstadoSesion;
  fin?: number;
  motivoFin?: string;
  clientes: string[];
  sinSenal?: boolean;
  anulacionPendiente?: boolean;
}
