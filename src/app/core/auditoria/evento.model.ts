import { Archivo } from '../archivos/archivo.model';

export type AccionEvento =
  'crear' | 'cambiar' | 'adjuntar' | 'pedir' | 'devolver' | 'aprobar' | 'publicar' | 'descartar' | 'activar' | 'desactivar' | 'exportar';

// Cómo estaba y cómo quedó.
export interface Cambio {
  campo: string;
  antes: string;
  ahora: string;
  // Si lo que cambió es un archivo, para poder abrir los dos.
  archivos?: { antes?: Archivo; ahora: Archivo };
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
