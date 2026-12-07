import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';

export interface PermisosDelegados {
  crear: boolean;
  suspender: boolean;
  baja: boolean;
  cerrarSesiones: boolean;
  asignarAccesos: boolean;
}

export interface Delegacion {
  id: string;
  sub: string;
  /** Unidad donde trabaja el responsable. */
  unidad: string;
  /** Ámbito: unidades que atiende (la suya y otras). Si falta, solo la suya. */
  unidades?: string[];
  tipos: TipoUsuarioId[];
  permisos: PermisosDelegados;
  apps: string[];
  perfiles?: string[];
  hasta: number;
  otorgadoPor: string;
  creado: number;
  estado: 'vigente' | 'revocada';
}
