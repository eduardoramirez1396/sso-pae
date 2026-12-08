export type AccionEvento =
  'crear' | 'cambiar' | 'pedir' | 'devolver' | 'aprobar' | 'publicar' | 'descartar' | 'activar' | 'desactivar' | 'exportar';

// Cómo estaba y cómo quedó.
export interface Cambio {
  campo: string;
  antes: string;
  ahora: string;
}

export interface Evento {
  id: string;
  t: number;
  actor: string;
  sub: string;
  accion: AccionEvento;
  objeto: string;
  url?: string;
  detalle: string;
  cambios?: Cambio[];
}
