const GENERAL = 'No se pudo completar la acción.';
const PROPIOS: Record<string, string> = {
  NotReadableError: 'No se pudo leer el archivo.',
  QuotaExceededError: 'No hay más lugar en este navegador. No se guardó.',
};

// Los avisos del navegador vienen en inglés: esos no se muestran tal cual.
export function mensajeError(e: unknown): string {
  if (e instanceof DOMException) return PROPIOS[e.name] ?? GENERAL;
  return e instanceof Error ? e.message : GENERAL;
}
