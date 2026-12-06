/** Siempre da el mismo número entre 0 y 1 para la misma semilla. */
export function azar(semilla: number): number {
  const x = Math.sin(semilla * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
