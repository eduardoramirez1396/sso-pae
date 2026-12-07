export interface SistemaSso {
  id: string;
  nombre: string;
}

export interface UnidadSso {
  nombre: string;
  grupo: string;
  // Una unidad territorial: sirve como ámbito de una regla.
  territorial: boolean;
}

export interface CatalogosSso {
  sistemas: SistemaSso[];
  unidades: UnidadSso[];
}
