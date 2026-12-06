import { OpcionPerfil } from '@features/permisos/models/opcion-perfil.model';

export interface Sistema {
  id: string;
  nombre: string;
  descripcion: string;
  icono: string;
  color: string;
  opciones: OpcionPerfil[];
  perfiles: string[];
  entrada: string;
  cerrado?: string;
}
