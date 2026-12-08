// Una tabla que sale de una corrida: las filas del archivo se juntan por unas columnas y se suman otras.
export interface Resultado {
  id: string;
  nombre: string;
  // Datos del archivo o reglas del proceso, por su id.
  por: string[];
  suma: string[];
  // Qué es cada fila del archivo: Colegios.
  cuenta: string;
  // Solo entran las filas que tienen uno de estos valores.
  solo?: { dato: string; valores: string[] };
}

export type DatosResultado = Omit<Resultado, 'id'>;
