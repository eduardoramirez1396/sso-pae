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
  /** Puede quedar vacía: entonces el permiso es entrar a la opción. */
  acciones: AccionApp[];
  /** Subopciones del menú, en tantos niveles como haga falta. */
  opciones?: OpcionApp[];
}

export interface ModuloApp {
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
  opciones: OpcionApp[];
}
