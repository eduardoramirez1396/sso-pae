export const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function textoCatalogo(t: string): string {
  const v = (t ?? '').trim().replace(/\s+/g, ' ');
  return v ? v.charAt(0).toLocaleUpperCase('es') + v.slice(1) : '';
}
