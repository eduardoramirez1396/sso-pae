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
}

export interface BorradorRenovacion {
  aid: string;
  hasta?: number;
}
