import { MetodoFactor } from '@features/politicas/models/politica.model';
import { Identidad } from './identidad.model';
import { TipoUsuarioId } from './tipo-usuario.model';

export interface DefPersona {
  sub: string;
  codigo: string;
  usuario: string;
  nombre: string;
  correo: string;
  correoPersonal?: string;
  tipo: TipoUsuarioId;
  unidad: string;
  cargo: string;
  factor: MetodoFactor | null;
  exigeAutenticador?: boolean;
  estado?: Identidad['estado'];
  bloqueada?: boolean;
  diasSinIngreso?: number;
  directorio?: boolean;
}
