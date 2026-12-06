import { Tono } from '../../models/tono.model';

export interface Columna<T> {
  id: string;
  titulo: string;
  valor: (f: T) => string;
  sub?: (f: T) => string;
  tono?: (f: T) => Tono | null;
  movil?: boolean;
  mono?: boolean;
  orden?: (f: T) => number | string;
  etiquetas?: (f: T) => { t: string; sub?: string }[];
}
