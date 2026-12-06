import { Politica } from './politica.model';

export interface BorradorPolitica {
  politica: Omit<Politica, 'version' | 'publicada' | 'autor'>;
  cerrarSesiones: boolean;
}
