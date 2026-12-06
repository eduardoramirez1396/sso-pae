import { TemporadaFiesta } from '../models/fiesta.model';

// Mes y día. Para mover una fecha o agregar otra, basta cambiar esta lista.
export const TEMPORADAS: TemporadaFiesta[] = [
  { fiesta: 'maestro', desde: '07-01', hasta: '07-07' },
  { fiesta: 'patrias', desde: '07-15', hasta: '07-31' },
  { fiesta: 'navidad', desde: '12-08', hasta: '12-26' },
];
