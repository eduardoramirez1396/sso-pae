export interface EnlaceUnico {
  hash: string;
  sub: string;
  tipo: 'recuperar' | 'activar';
  vence: number;
  usado: boolean;
  origen?: 'persona' | 'admin';
}
