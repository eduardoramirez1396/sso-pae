import { ClienteOidc } from '../../models/cliente-oidc.model';

export const COLORES: { id: ClienteOidc['color']; clase: string }[] = [
  { id: 'violeta', clase: 'bg-marca-500' },
  { id: 'turquesa', clase: 'bg-teal-500' },
  { id: 'ambar', clase: 'bg-amber-400' },
  { id: 'cielo', clase: 'bg-sky-500' },
  { id: 'rosa', clase: 'bg-rose-400' },
];

export const PASOS = [
  { n: 1, t: 'Datos' },
  { n: 2, t: 'Estructura' },
  { n: 3, t: 'Perfiles y permisos' },
];
