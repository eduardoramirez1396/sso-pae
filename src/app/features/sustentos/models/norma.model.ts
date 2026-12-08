export interface Norma {
  // Como se cita: el tipo, el número y el nombre.
  cita: string;
  para: string;
  // Palabras que, si aparecen en la regla, la vuelven recomendable.
  temas: string[];
}

export interface Recomendada {
  cita: string;
  porque: string;
}
