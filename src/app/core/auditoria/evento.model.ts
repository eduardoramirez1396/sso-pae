export type AccionEvento =
  'crear' | 'cambiar' | 'pedir' | 'devolver' | 'aprobar' | 'publicar' | 'descartar' | 'activar' | 'desactivar' | 'exportar';

export interface Evento {
  id: string;
  t: number;
  actor: string;
  sub: string;
  accion: AccionEvento;
  objeto: string;
  url?: string;
  detalle: string;
}
