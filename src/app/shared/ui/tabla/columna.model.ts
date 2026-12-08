import { Tono } from '../../models/tono.model';

export interface Columna<T> {
  id: string;
  titulo: string;
  valor: (f: T) => string;
  sub?: (f: T) => string;
  tono?: (f: T) => Tono | null;
  movil?: boolean;
  mono?: boolean;
  // A la derecha, para comparar cifras.
  numero?: boolean;
  // Lo que va al archivo, si no es lo mismo que se ve: 1250.5 en vez de 1,250.50.
  exporta?: (f: T) => string;
  // Texto largo: ocupa varias líneas en vez de empujar a las demás columnas.
  larga?: boolean;
  orden?: (f: T) => number | string;
  etiquetas?: (f: T) => { t: string; sub?: string }[];
}
