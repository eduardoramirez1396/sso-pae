export type Traje = 'sierra' | 'cusco' | 'selva' | 'marinera' | 'chalan' | 'puno';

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
