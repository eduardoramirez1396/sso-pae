import { DefinicionDato } from './dato.model';
import { TipoRegla } from './regla.model';

// Una idea llena de una vez para qué sirve la regla, cómo decide y qué devuelve.
export interface IdeaRegla {
  // Sin nombre, es una idea para la regla que se está escribiendo.
  nombre?: string;
  para: string;
  tipo: TipoRegla;
  salida?: DefinicionDato;
}
