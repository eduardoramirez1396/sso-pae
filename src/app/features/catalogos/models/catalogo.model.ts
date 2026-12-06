export type TipoCatalogo = 'documento' | 'modalidad';

export interface ItemCatalogo {
  id: string;
  nombre: string;
  activo: boolean;
  creado?: number;
  creadoPor?: string;
}

export interface DefCatalogo {
  id: TipoCatalogo;
  nombre: string;
  singular: string;
  articulo: string;
  donde: string;
  icono: string;
}
