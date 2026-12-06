export type Traje = 'sierra' | 'cusco' | 'selva' | 'marinera' | 'chalan' | 'puno';

export type Brazo = 'abajo' | 'saluda' | 'senala' | 'festeja';

export interface Personaje {
  piel: string;
  pelo: string;
  ropa: string;
  peinado: 'corto' | 'largo' | 'trenzas' | 'rulos' | 'recogido';
  traje?: Traje;
  ojos: 'abiertos' | 'felices';
  come?: boolean;
  lentes?: boolean;
  corbata?: string;
}

export interface Escolar extends Personaje {
  x: number;
  come: boolean;
  manga?: string;
  plato: 'arroz' | 'sopa' | 'fruta';
}
