export function motivosEstadoOpcion(activar: boolean, nombre: string): string[] {
  return activar
    ? [`Se vuelve a usar ${nombre}.`, 'Cambió la norma y vuelve a corresponder.', 'Pedido de recursos humanos.', 'Se desactivó por error.']
    : [
        `Ya no se usa ${nombre}.`,
        'Cambió la norma y ya no corresponde.',
        'Se repite con otra opción.',
        'Pedido de recursos humanos.',
        'Se registró por error.',
      ];
}
