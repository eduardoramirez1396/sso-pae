import { Punto } from '../utils/lienzo.util';

// Cómo dejó ordenado el lienzo de un proceso la última persona que lo movió.
export interface Lienzo {
  lugares: Record<string, Punto>;
  // Reglas de otros procesos que se trajeron para conectarlas.
  traidas: string[];
}
