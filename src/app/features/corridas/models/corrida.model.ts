import { Dato } from '@features/reglas/models/dato.model';
import { ContenidoRegla } from '@features/reglas/models/regla.model';
import { Situacion } from '@features/situaciones/models/situacion.model';

export interface ReglaCorrida {
  codigo: string;
  contenido: ContenidoRegla;
  // Todo lo que hay que saber del caso, contando lo que piden las reglas en las que se apoya.
  pide: Dato[];
  previstas: Situacion[];
}

// Cada categoría del proceso es un paso.
export interface PasoCorrida {
  nombre: string;
  reglas: ReglaCorrida[];
  // Lo que ningún paso anterior preguntó.
  campos: Dato[];
}

export interface RespuestaCorrida {
  texto: string;
  valor: string;
  mensaje: string;
  // Por qué no hay respuesta.
  falta: string;
  // La versión que le tocó, si depende de una fecha del caso.
  version: number | null;
}
