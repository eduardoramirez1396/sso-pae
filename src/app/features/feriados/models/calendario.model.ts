export interface DiaSaltado {
  fecha: string;
  nombre: string;
}

// Los días de trabajo en un lugar. Anota lo que encuentra al contar, para poder explicar el resultado.
export interface Calendario {
  habil: (fecha: string) => boolean;
  // Los feriados de lunes a viernes que no se contaron.
  saltados: DiaSaltado[];
  // Los años que se tocaron y todavía no tienen todos sus feriados.
  incompletos: number[];
}
