import { Permiso } from '@features/permisos/models/permiso.model';

export interface ItemNav {
  t: string;
  url: string;
  icono: string;
  permiso?: Permiso;
  exacto?: boolean;
  claves?: string;
  tambien?: string[];
  alterno?: { url: string; permiso: Permiso };
  contador?: 'aprobar';
  paso?: number;
}

export interface GrupoNav {
  t: string;
  items: ItemNav[];
}
