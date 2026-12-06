export function cuentaNoActiva(i: { estado: string }): string | null {
  if (i.estado === 'suspendida') return 'Su cuenta está suspendida.';
  if (i.estado === 'pendiente') return 'Su cuenta aún no está aprobada.';
  if (i.estado === 'baja') return 'Su cuenta está dada de baja.';
  return null;
}

export function estadoTexto(i: { bloqueada: boolean; estado: string }): string {
  if (i.bloqueada) return 'Bloqueada';
  return (
    ({ activa: 'Activa', pendiente: 'Por aprobar', suspendida: 'Suspendida', baja: 'De baja' } as Record<string, string>)[i.estado] ??
    i.estado
  );
}

export function estadoTono(i: { bloqueada: boolean; estado: string }): 'ok' | 'aviso' | 'peligro' | 'neutra' | 'info' {
  if (i.bloqueada) return 'peligro';
  return (
    (
      { activa: 'ok', pendiente: 'info', suspendida: 'aviso', baja: 'neutra' } as Record<
        string,
        'ok' | 'aviso' | 'peligro' | 'neutra' | 'info'
      >
    )[i.estado] ?? 'neutra'
  );
}
