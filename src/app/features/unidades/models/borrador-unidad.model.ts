import { Unidad } from './unidad.model';

export interface BorradorUnidad {
  id?: string;
  nombre: string;
  abreviatura?: string;
  tipo: Unidad['tipo'];
  padre?: string;
  codigo: string;
  region?: string;
  provincia?: string;
  distrito?: string;
}
