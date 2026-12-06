import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';

export interface ReglaAcceso {
  id: string;
  perfil: string;
  tipos: TipoUsuarioId[];
  unidades: string[];
  ambito: string;
  automatica: boolean;
  cargos?: string[];
  hasta?: number;
  motivo: string;
  creada: number;
  creadaPor: string;
  estado: 'vigente' | 'retirada';
}
