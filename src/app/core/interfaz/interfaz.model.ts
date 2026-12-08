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
  // Ya está puesto: se marca con un check.
  hecho?: boolean;
  // Una raya antes, para separar grupos.
  separa?: boolean;
}
