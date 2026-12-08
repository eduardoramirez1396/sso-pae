import { Tono } from '@shared/models/tono.model';
import { EstadoNorma } from '../models/norma.model';

export const ESTADOS_NORMA: { id: EstadoNorma; t: string; tono: Tono }[] = [
  { id: 'vigente', t: 'Vigente', tono: 'ok' },
  { id: 'revisar', t: 'Por revisar', tono: 'aviso' },
  { id: 'derogada', t: 'Ya no rige', tono: 'peligro' },
];

export const estadoNorma = (id: EstadoNorma) => ESTADOS_NORMA.find((e) => e.id === id)!;
