export interface Impacto {
  personasActivas: number;
  nuevasConFactor: number;
  debenRegistrarApp: number;
  sesionesAbiertas: number;
  sesionesSinFactor: number;
  sesionesAcortadas: number;
  cercaDelBloqueo: number;
  lineas: string[];
}

export interface Cambio {
  campo: string;
  antes: string;
  despues: string;
}
