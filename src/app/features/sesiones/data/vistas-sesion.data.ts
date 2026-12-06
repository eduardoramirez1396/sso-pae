import { VistaSesion } from '../models/presencia.model';

export const EN_LINEA_MIN = 5;

export const VISTAS_SESION: { id: VistaSesion; t: string }[] = [
  { id: 'todas', t: 'Todas' },
  { id: 'linea', t: 'En línea' },
  { id: 'inactivas', t: 'Inactivas' },
  { id: 'sinsenal', t: 'Sin señal' },
];
