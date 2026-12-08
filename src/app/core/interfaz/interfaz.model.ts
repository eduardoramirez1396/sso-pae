import { Tono } from '@shared/models/tono.model';

export interface Aviso {
  id: string;
  texto: string;
  detalle?: string;
  tono: Tono;
}

export interface ItemMenu {
  id: string;
  etiqueta: string;
  icono?: string;
  tono?: 'peligro' | 'normal';
  deshabilitado?: boolean;
  ayuda?: string;
  // Una raya antes, para separar grupos.
  separa?: boolean;
}
