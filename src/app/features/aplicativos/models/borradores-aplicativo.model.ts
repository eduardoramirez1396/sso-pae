import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ClienteOidc } from './cliente-oidc.model';
import { ModuloApp } from './estructura.model';

export type BorradorAplicativo = ClienteOidc & {
  perfiles?: string[];
  tiposPerfil?: TipoUsuarioId[];
  estructura?: ModuloApp[];
  perfilesNuevos?: { nombre: string; tipos: TipoUsuarioId[]; permisos: string[] }[];
};

export interface BorradorPerfil {
  id?: string;
  app: string;
  nombre: string;
  descripcion: string;
  tipos: TipoUsuarioId[];
  permisos: string[];
}

export interface BorradorEstructura {
  app: string;
  modulos: ModuloApp[];
  cambios: string[];
}
