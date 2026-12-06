export const MINIMO_MOTIVO = 5;

export function exigirMotivo(motivo: string): string {
  const m = motivo.trim().replace(/[\s.]+$/, '');
  if (m.length < MINIMO_MOTIVO) throw new Error('Escribe el motivo.');
  return m;
}
