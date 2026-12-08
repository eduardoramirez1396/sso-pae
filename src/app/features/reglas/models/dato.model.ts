export type TipoDato = 'numero' | 'fecha' | 'texto' | 'lista' | 'sino';

export interface DefinicionDato {
  nombre: string;
  tipo: TipoDato;
  unidad?: string;
  opciones?: string[];
  // Puede responder varias opciones a la vez.
  varias?: boolean;
}

// Sin origen, el dato lo manda el sistema que consulta la regla.
export type OrigenDato = 'formula' | 'regla' | 'situacion';

export interface Dato extends DefinicionDato {
  id: string;
  origen?: OrigenDato;
}
