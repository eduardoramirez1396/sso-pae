import { TipoUnidad } from './tipo-unidad.model';

export interface Unidad {
  id: string;
  nombre: string;
  tipo: TipoUnidad;
  abreviatura?: string;
  padre?: string;
  codigo: string;
  region?: string;
  provincia?: string;
  distrito?: string;
  estado: 'activa' | 'inactiva';
  creada: number;
  creadaPor: string;
}
