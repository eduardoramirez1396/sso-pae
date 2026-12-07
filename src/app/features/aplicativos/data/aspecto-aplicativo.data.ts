import { ClienteOidc } from '../models/cliente-oidc.model';

export const TONO_APP: Record<ClienteOidc['color'], string> = {
  violeta: 'bg-marca-50 text-marca-700',
  turquesa: 'bg-teal-50 text-teal-700',
  ambar: 'bg-amber-50 text-amber-700',
  cielo: 'bg-sky-50 text-sky-700',
  rosa: 'bg-rose-50 text-rose-700',
};

export const iconoAplicativo = (c: ClienteOidc): string => c.icono ?? (c.tipo === 'movil' ? 'movil' : 'capas');
