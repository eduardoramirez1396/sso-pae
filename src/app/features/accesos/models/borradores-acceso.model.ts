import { PermisosDelegados } from '@features/responsables/models/delegacion.model';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';

export interface BorradorAcceso {
  sub: string;
  perfil: string;
  ambito: string;
}

export interface BorradorAccesos {
  perfiles: string[];
  subs: string[];
  ambito: string;
  hasta?: number;
  motivo: string;
  modo: 'grupo' | 'varias' | 'una';
  grupo?: { tipos: TipoUsuarioId[]; unidades: string[]; automatica: boolean };
  ficha?: string;
  persona?: string;
  volverA?: string;
  /** Si además administrará a otros de su unidad (responsable de accesos). */
  responsable?: {
    unidad: string;
    unidades?: string[];
    tipos: TipoUsuarioId[];
    permisos: PermisosDelegados;
    apps: string[];
    perfiles?: string[];
    hasta: number;
  };
}

export interface BorradorRenovacion {
  aid: string;
  hasta?: number;
}
