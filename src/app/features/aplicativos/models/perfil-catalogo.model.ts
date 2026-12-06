import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';

export interface PerfilCatalogo {
  id: string;
  app: string;
  nombre: string;
  descripcion: string;
  tipos: TipoUsuarioId[];
  privilegiado?: boolean;
  permisos?: string[];
}
