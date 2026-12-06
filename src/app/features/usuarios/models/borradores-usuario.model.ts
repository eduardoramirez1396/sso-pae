import { CuentaPersona } from './cuenta-persona.model';
import { DatosPersona } from './persona.model';
import { TipoUsuarioId } from './tipo-usuario.model';

export interface BorradorIdentidad {
  nombre: string;
  persona: DatosPersona;
  modalidad?: string;
  usuario: string;
  correo: string;
  correoPersonal?: string;
  foto?: string;
  tipo: TipoUsuarioId;
  unidad: string;
  cargo: string;
  perfiles: string[];
  ambitos?: Record<string, string>;
  automaticos?: string[];
  volver?: string;
}

export interface BorradorPersona {
  sub: string;
  persona: DatosPersona;
  correo: string;
  correoPersonal?: string;
  foto?: string;
  modalidad?: string;
  cuenta?: CuentaPersona;
  volver?: string;
}
