export type TipoUsuarioId = 'personal_pae' | 'miembro_cgc' | 'proveedor' | 'personal_campo' | `tu-${string}`;

export interface TipoUsuario {
  id: TipoUsuarioId;
  nombre: string;
  externo: boolean;
  inactivo?: boolean;
}
