import { Permiso } from '@features/permisos/models/permiso.model';

export type Seccion = 'accesos' | 'aprobar';

export interface Tarjeta {
  id: string;
  t: string;
  d: string;
  url: string;
  icono: string;
  permiso: Permiso;
  n: number;
  pendiente?: boolean;
}
