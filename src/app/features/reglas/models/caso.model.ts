import { DiaSaltado } from '@features/feriados/models/calendario.model';

export interface Caso {
  id: string;
  nombre: string;
  datos: Record<string, string>;
}

export interface CondicionEvaluada {
  texto: string;
  cumple: boolean;
  // Lo que trae el caso, para decir por qué no cumple.
  trae: string;
}

export interface ItemEvaluado {
  n: number;
  id: string;
  union: 'y' | 'o';
  cumple: boolean;
  condiciones: CondicionEvaluada[];
}

// Un valor que no vino en el pedido: lo calculó una fórmula o lo decidió otra regla.
export interface Intermedio {
  id: string;
  nombre: string;
  texto: string;
  // Código de la regla, si viene de otra.
  regla?: string;
}

export interface ResultadoCaso {
  califica: boolean;
  valor: string;
  item: number | null;
  mensaje: string;
  // Por qué no se pudo calcular el valor.
  falta: string;
  items: ItemEvaluado[];
  intermedios: Intermedio[];
  // Al contar días hábiles: los feriados que no se contaron y los años que faltan cargar.
  saltados: DiaSaltado[];
  incompletos: number[];
}
