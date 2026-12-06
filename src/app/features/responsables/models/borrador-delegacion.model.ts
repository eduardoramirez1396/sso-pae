import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { PermisosDelegados } from './delegacion.model';

export interface BorradorDelegacion {
  sub: string;
  unidad: string;
  tipos: TipoUsuarioId[];
  permisos: PermisosDelegados;
  apps: string[];
  perfiles?: string[];
  hasta: number;
  volver?: string;
}
