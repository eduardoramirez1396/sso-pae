export type TipoUnidadBase = 'sede' | 'oficina' | 'ut' | 'cgc' | 'empresa';

export type TipoUnidad = TipoUnidadBase | `t-${string}`;

export interface TipoUnidadDef {
  id: TipoUnidad;
  nombre: string;
  plural: string;
  descripcion: string;
  padre: TipoUnidad[];
  icono: string;
  codigo: string;
  externos: boolean;
  propio?: boolean;
  creado?: number;
  creadoPor?: string;
}
