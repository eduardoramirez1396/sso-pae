import { MetodoFactor } from '@features/politicas/models/politica.model';
import { TipoUsuarioId } from './tipo-usuario.model';

export type EstadoIdentidad = 'pendiente' | 'activa' | 'suspendida' | 'baja';

export type TipoDocumento = 'DNI' | 'CE' | 'PAS' | 'CPP';

export type GradoAcademico = string;

export type Sexo = 'F' | 'M';

export interface Identidad {
  sub: string;
  codigo: string;
  usuario: string;
  nombre: string;
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  tipoDocumento?: TipoDocumento;
  numeroDocumento?: string;
  sexo?: Sexo;
  nacimiento?: string;
  celular?: string;
  grado?: GradoAcademico;
  correo: string;
  correoPersonal?: string;
  foto?: string;
  tipo: TipoUsuarioId;
  unidad: string;
  cargo: string;
  estado: EstadoIdentidad;
  bloqueada: boolean;
  bloqueadaEn?: number;
  fallidos: number;
  claveHash?: string;
  claveCambiada?: number;
  debeCambiarClave?: boolean;
  claveTemporalVence?: number;
  modalidad?: string;
  factor: MetodoFactor | null;
  totp?: string;
  totpUltimoPaso?: number;
  exigeAutenticador: boolean;
  idDirectorio?: string;
  ultimoIngreso?: number;
  creado: number;
  creadoPor: string;
  solicitadoPor?: string;
  rechazada?: boolean;
}
