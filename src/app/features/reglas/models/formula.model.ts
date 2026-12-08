export type Operacion =
  'mas' | 'menos' | 'por' | 'entre' | 'porciento' | 'tope' | 'minimo' | 'dias' | 'anios' | 'habiles' | 'masHabiles' | 'menosHabiles';

// Un dato (o el resultado de otra fórmula o regla) o un número escrito.
export interface Operando {
  dato: string;
  numero: string;
}

export interface PasoFormula extends Operando {
  id: string;
  op: Operacion;
}

// Se calcula de arriba hacia abajo. En el primer paso la operación no cuenta: es con lo que empieza.
export interface Formula {
  id: string;
  nombre: string;
  unidad: string;
  decimales: number;
  // Los decimales que sobran se quitan sin redondear: 7.489 queda en 7.48.
  corta?: boolean;
  // Se completa al que sigue: 32.6 latas son 33.
  sube?: boolean;
  pasos: PasoFormula[];
}
