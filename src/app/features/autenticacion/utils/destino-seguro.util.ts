// Solo rutas internas, para evitar redirecciones abiertas.
export function destinoSeguro(destino?: string | null): string | undefined {
  if (!destino) return undefined;
  return /^\/(?![/\\])[^\s\\]*$/.test(destino) ? destino : undefined;
}
