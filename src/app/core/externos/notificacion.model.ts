import { Tono } from '@shared/models/tono.model';

export interface Notificacion {
  id: string;
  sub: string;
  t: number;
  titulo: string;
  texto: string;
  tono: Tono;
  leida: boolean;
  enlace?: string;
}
