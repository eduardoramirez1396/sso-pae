export interface ClienteOidc {
  clientId: string;
  nombre: string;
  descripcion: string;
  tipo: 'spa' | 'movil';
  uris: string[];
  urisSalida: string[];
  estado: 'activo' | 'inactivo';
  color: 'violeta' | 'turquesa' | 'ambar' | 'cielo' | 'rosa';
  icono?: string;
  inicio: string;
  ejecutable: boolean;
  creado: number;
  responsable?: string;
  baja?: number;
  motivoBaja?: string;
}
