import { Punto } from '../utils/lienzo.util';
import { Lados } from '../utils/ruta.util';

// Cómo dejó ordenado el lienzo de un proceso la última persona que lo movió.
export interface Lienzo {
  lugares: Record<string, Punto>;
  // Reglas de otros procesos que se trajeron para conectarlas.
  traidas: string[];
  // Las líneas que alguien hizo salir o llegar por un lado, por su id.
  lados?: Record<string, Lados>;
}
