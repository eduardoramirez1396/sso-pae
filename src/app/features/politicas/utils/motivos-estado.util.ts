export function motivosEstadoTipo(activar: boolean, nombre: string): string[] {
  return activar
    ? [
        `Vuelven a ingresar personas como ${nombre}.`,
        'Empieza una nueva convocatoria.',
        'Pedido de la jefatura mediante memorando.',
        'Se desactivó por error.',
      ]
    : [
        `Ya no ingresarán más personas como ${nombre}.`,
        'Se usará otro tipo de usuario en su lugar.',
        'Terminó la convocatoria.',
        'Cambio en la política de ingreso.',
        'Pedido de la jefatura mediante memorando.',
      ];
}
