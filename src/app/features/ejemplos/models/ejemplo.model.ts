import { Caso } from '@features/reglas/models/caso.model';
import { ContenidoRegla, EstadoVersion, Regla } from '@features/reglas/models/regla.model';

export interface Ejemplo {
  regla: Regla;
  casos: Caso[];
}

export type FichaEjemplo = Pick<ContenidoRegla, 'nombre' | 'descripcion' | 'categoria' | 'sistemas' | 'salida' | 'sustento' | 'dueno'> &
  Partial<Pick<ContenidoRegla, 'tipo' | 'hasta' | 'manda'>>;

// Lo que cambia entre una versión y otra.
export interface VersionEjemplo extends Partial<Pick<ContenidoRegla, 'tipo' | 'valor' | 'formula' | 'formulas' | 'items'>> {
  hace: number;
  estado?: EstadoVersion;
  pedida?: boolean;
  cambio?: string;
}
