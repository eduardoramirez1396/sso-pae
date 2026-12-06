export type EstadoRecurso = 'activo' | 'inactivo';

export interface AccionApp {
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
}

export interface OpcionApp {
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
  acciones: AccionApp[];
}

export interface ModuloApp {
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
  opciones: OpcionApp[];
}
