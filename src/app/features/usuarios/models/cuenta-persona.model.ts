import { TipoUsuarioId } from './tipo-usuario.model';

export interface CuentaPersona {
  tipo: TipoUsuarioId;
  unidad: string;
  cargo: string;
}

export interface CambioCuenta {
  campo: 'tipo de usuario' | 'unidad' | 'cargo';
  antes: string;
  despues: string;
}
