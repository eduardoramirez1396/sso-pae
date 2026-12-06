export interface OpcionPermitida {
  nombre: string;
  acciones: string[];
}

export interface ModuloPermitido {
  nombre: string;
  opciones: OpcionPermitida[];
}
