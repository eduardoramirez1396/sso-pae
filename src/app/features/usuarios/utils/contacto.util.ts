import { Identidad } from '../models/identidad.model';

export const DOMINIO_PAE = 'pae.gob.pe';

export const FORMA_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function errorCorreoPersonal(personal: string, institucional: string, dueno?: Identidad): string {
  const c = personal.trim().toLowerCase();
  if (!c) return '';
  if (c === institucional.trim().toLowerCase()) return 'Debe ser distinto del correo institucional.';
  if (c.endsWith('@' + DOMINIO_PAE)) return 'Un correo del PAE va en el institucional. Aquí va uno personal.';
  if (dueno) return `Ese correo ya lo usa ${dueno.nombre}.`;
  if (!FORMA_CORREO.test(c)) return 'Revisa el correo: debe tener la forma nombre@dominio.com.';
  return '';
}

export function errorFoto(f?: string): string {
  if (!f) return '';
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f)) return 'La foto no es una imagen válida.';
  if (f.length > 300_000) return 'La foto pesa demasiado. Elige otra.';
  return '';
}
