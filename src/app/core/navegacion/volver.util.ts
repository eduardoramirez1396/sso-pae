// Solo rutas de la consola, para evitar redirecciones abiertas.
export function volverSeguro(u: string | undefined | null): string | undefined {
  return u && u.startsWith('/admin/') && !u.startsWith('//') && !u.includes('://') ? u : undefined;
}
