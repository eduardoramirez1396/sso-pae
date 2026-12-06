import { ClienteOidc } from '@features/aplicativos/models/cliente-oidc.model';

export const COLORES_SISTEMA: Record<ClienteOidc['color'], string> = {
  violeta: 'bg-marca-50 text-marca-700 ring-marca-100',
  turquesa: 'bg-teal-50 text-teal-700 ring-teal-100',
  ambar: 'bg-amber-50 text-amber-700 ring-amber-100',
  cielo: 'bg-sky-50 text-sky-700 ring-sky-100',
  rosa: 'bg-rose-50 text-rose-700 ring-rose-100',
};
