import { TipoUsuario } from '../models/tipo-usuario.model';

export const TIPOS_USUARIO: TipoUsuario[] = [
  { id: 'personal_pae', nombre: 'Personal del PAE', externo: false },
  { id: 'miembro_cgc', nombre: 'Miembro de CGC', externo: true },
  { id: 'proveedor', nombre: 'Proveedor', externo: true },
  { id: 'personal_campo', nombre: 'Personal en campo', externo: false },
];
