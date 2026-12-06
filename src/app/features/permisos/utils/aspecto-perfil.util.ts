import { OpcionPerfil } from '../models/opcion-perfil.model';

const PALETA = [
  'bg-marca-50 text-marca-700 ring-marca-100',
  'bg-acento-50 text-acento-700 ring-acento-100',
  'bg-amber-50 text-amber-700 ring-amber-100',
  'bg-teal-50 text-teal-700 ring-teal-100',
  'bg-rose-50 text-rose-700 ring-rose-100',
  'bg-violet-50 text-violet-700 ring-violet-100',
];

export function tonoDe(o: OpcionPerfil): string {
  if (o.privilegiado) return 'bg-acento-50 text-acento-700 ring-acento-100';
  let h = 0;
  for (const c of o.perfil) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

export function iconoDe(o: OpcionPerfil): string {
  if (o.delegacion) return 'usuarios';
  if (o.privilegiado) return 'escudo-check';
  if (o.permisos && o.permisos <= 6) return 'ojo';
  return 'credencial';
}
