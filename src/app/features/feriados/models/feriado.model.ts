// Un día, o varios seguidos, en que no se trabaja.
export interface Feriado {
  id: string;
  nombre: string;
  desde: string;
  // Vacío si es un solo día.
  hasta: string;
  // Vacío si es en todo el país.
  regiones: string[];
  // Cae en la misma fecha desde ese año en adelante. Semana Santa, por ejemplo, no.
  cadaAnio: boolean;
  // El número de la norma o su enlace.
  norma: string;
}

export type DatosFeriado = Omit<Feriado, 'id'>;

// Con las fechas que le tocan en un año.
export interface FeriadoEnAnio {
  feriado: Feriado;
  desde: string;
  hasta: string;
}
