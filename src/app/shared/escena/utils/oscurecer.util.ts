export function oscurecer(hex: string, factor: number): string {
  const canales = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * factor));
  return `#${canales.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}
