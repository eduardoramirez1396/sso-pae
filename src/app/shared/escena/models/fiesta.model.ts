export type Fiesta = 'navidad' | 'patrias' | 'maestro';

export interface TemporadaFiesta {
  fiesta: Fiesta;
  desde: string;
  hasta: string;
}
