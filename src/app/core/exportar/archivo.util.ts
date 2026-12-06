// Evita que una celda se ejecute como fórmula al abrir el CSV en una hoja de cálculo.
export function neutralizar(v: string): string {
  return /^[=+\-@]/.test(v) ? `'${v}` : v;
}

export function nombreArchivo(t: string): string {
  return (
    t
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'tabla'
  );
}
