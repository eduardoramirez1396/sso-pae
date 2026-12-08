import { DefinicionDato } from './dato.model';
import { Formula } from './formula.model';

export type TipoRegla = 'parametro' | 'tabla' | 'formula';

export type EstadoVersion = 'borrador' | 'aprobada' | 'publicada';

export type Operador =
  'igual' | 'distinto' | 'mayor' | 'mayorIgual' | 'menor' | 'menorIgual' | 'entre' | 'contiene' | 'empieza' | 'alguno' | 'ninguno';

export interface Condicion {
  id: string;
  dato: string;
  op: Operador;
  valores: string[];
  // Se compara con otro dato en vez de un valor escrito: en valores va su id.
  otro?: boolean;
}

// Lo que toma un ítem o la regla entera: un valor escrito o el resultado de una fórmula.
export interface Toma {
  valor: string;
  formula?: string;
}

export interface ItemRegla extends Toma {
  id: string;
  union: 'y' | 'o';
  condiciones: Condicion[];
  // Texto para la persona: por qué le tocó ese valor.
  mensaje?: string;
}

// El valor (o fórmula) general vale para todos en un parámetro; en una tabla, para quien no cumple ningún ítem.
export interface ContenidoRegla extends Toma {
  nombre: string;
  descripcion: string;
  categoria: string;
  sistemas: string[];
  tipo: TipoRegla;
  salida: DefinicionDato;
  formulas: Formula[];
  items: ItemRegla[];
  desde: string;
  hasta: string;
  // El dato con la fecha que decide qué versión le toca a cada caso. Sin él, manda el día en que se consulta.
  manda?: string;
  ambito: string;
  sustento: string;
  dueno: string;
}

export interface Marca {
  por: string;
  sub: string;
  t: number;
}

export interface VersionRegla {
  n: number;
  estado: EstadoVersion;
  contenido: ContenidoRegla;
  cambio: string;
  creada: Marca;
  editada?: Marca;
  // Todos los que la cambiaron, no solo el último: ninguno de ellos la aprueba.
  editores?: string[];
  pedida?: Marca;
  devuelta?: Marca & { motivo: string };
  aprobada?: Marca;
  publicada?: Marca;
  descartada?: Marca & { motivo: string };
}

export interface Regla {
  codigo: string;
  proceso: string;
  activa: boolean;
  versiones: VersionRegla[];
}
