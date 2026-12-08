export const MINIMO_MOTIVO = 5;

export const motivoLimpio = (t: string): string => t.trim().replace(/[\s.]+$/, '');

export function exigirMotivo(motivo: string): string {
  const m = motivoLimpio(motivo);
  if (m.length < MINIMO_MOTIVO) throw new Error('Escribe el motivo.');
  return m;
}
