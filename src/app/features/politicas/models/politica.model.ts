import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';

export type MetodoFactor = 'correo' | 'app';

export type MetodoIngreso = 'cuenta_pae' | 'directorio';

export interface Politica {
  tipo: TipoUsuarioId;
  version: number;
  publicada: number;
  autor: string;
  sustento: string;
  dobleFactor: 'obligatorio' | 'opcional';
  metodos: MetodoFactor[];
  metodoIngreso: MetodoIngreso;
  sesionMin: number;
  inactividadMin: number;
  intentos: number;
  diasSinIngreso: number;
  primeraClave?: 'enlace' | 'documento';
  sesionUnica: boolean;
  ventanaUnica: boolean;
}
