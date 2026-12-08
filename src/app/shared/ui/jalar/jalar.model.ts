// Algo que se puede jalar con el mouse o el dedo y soltar en otro lado.
export interface PiezaJalada {
  tipo: string;
  id: string;
  t: string;
}

export interface Soltada {
  pieza: PiezaJalada;
  // Dónde se soltó, en la ventana.
  x: number;
  y: number;
}
