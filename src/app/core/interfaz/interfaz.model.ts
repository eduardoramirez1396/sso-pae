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
  // Más palabras con las que se encuentra, en un menú largo.
  tambien?: string;
  // Sigue a la vista aunque no coincida con lo buscado.
  siempre?: boolean;
  // Una raya antes, para separar grupos.
  separa?: boolean;
}
