interface SituacionAplicativo {
  nombre: string;
  personas: number;
  motivoBaja?: string;
}

interface SituacionConexion {
  nombre: string;
  falla: boolean;
}

const enMinuscula = (t: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

export function motivosEstadoAplicativo(activar: boolean, { nombre, personas, motivoBaja }: SituacionAplicativo): string[] {
  return activar
    ? [
        ...(motivoBaja ? [`Ya no aplica el motivo de la baja (${enMinuscula(motivoBaja)}).`] : []),
        `Terminó el mantenimiento de ${nombre} y se probó que funciona.`,
        'La versión nueva ya está instalada y probada.',
        ...(personas > 1 ? [`${personas} personas necesitan volver a usarlo.`] : []),
        'Se revisó el incidente de seguridad y quedó cerrado.',
        'Se dio de baja por error.',
        'Pedido del área usuaria mediante memorando.',
      ]
    : [
        `Mantenimiento programado de ${nombre}.`,
        'Se instala una versión nueva; vuelve al terminar.',
        'Incidente de seguridad: se cierra mientras se revisa.',
        ...(personas ? [] : ['Nadie lo usa por ahora.']),
        'Lo reemplaza otro sistema.',
        'Terminó el contrato con el proveedor.',
        'Pedido del área usuaria mediante memorando.',
      ];
}

export function motivosEstadoConexion(activar: boolean, { nombre, falla }: SituacionConexion): string[] {
  return activar
    ? [
        `El otro sistema ya responde y se puede usar ${nombre}.`,
        'Terminó el mantenimiento del otro sistema.',
        'Se corrigió la dirección y la clave.',
        'Se renovó el convenio para compartir datos.',
        'Se desactivó por error.',
      ]
    : [
        ...(falla ? [`${nombre} falla y se revisa con el otro sistema.`] : []),
        'El otro sistema está en mantenimiento.',
        'Llegan datos con errores y se están revisando.',
        'Se sospecha que la clave quedó expuesta.',
        'Terminó el convenio para compartir datos.',
        'Ya no se necesitan estos datos.',
      ];
}
