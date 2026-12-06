export function motivosEstadoUnidad(activar: boolean, nombre: string): string[] {
  return activar
    ? [
        `${nombre} vuelve a funcionar.`,
        'Se aprobó su reapertura por resolución.',
        'Vuelve a tener personal asignado.',
        'Se desactivó por error.',
      ]
    : [
        `${nombre} dejó de funcionar.`,
        'Se unió con otra unidad por resolución.',
        'Cambio en la estructura de la institución.',
        'Ya no tiene personal asignado.',
        'Se registró dos veces.',
      ];
}
