// A qué le puede pasar algo: un lugar, un lote, un vehículo.
export interface Alcance {
  id: string;
  nombre: string;
  // Qué le puede pasar.
  ejemplo: string;
  icono: string;
}

// Las palabras que se usan al activar una situación y al contar dónde pasa.
export interface FrasesAlcance {
  pregunta: string;
  pista: string;
  // Cómo se llama en el caso que manda el sistema.
  dato: string;
  uno: string;
  varios: string;
}

export type AlcanceEnTexto = Alcance & FrasesAlcance & { t: string };
