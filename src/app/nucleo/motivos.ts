export const MINIMO_MOTIVO = 5;

/** El motivo limpio y sin punto final, o un error si falta. La pantalla apaga el botón; esto lo vuelve a revisar al guardar. */
export function exigirMotivo(motivo: string): string {
  const m = motivo.trim().replace(/[\s.]+$/, '');
  if (m.length < MINIMO_MOTIVO) throw new Error('Escribe el motivo.');
  return m;
}

const enMinuscula = (t: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

/** Sugerencias para activar o desactivar, según qué es y lo que se sabe de él. */
export function ideasEstado(que: 'aplicativo' | 'conexion' | 'unidad' | 'tipo' | 'opcion', activar: boolean, d: { nombre: string; personas?: number; motivoBaja?: string; falla?: boolean }): string[] {
  const { nombre, personas = 0 } = d;
  const volver = d.motivoBaja ? [`Ya no aplica el motivo de la baja (${enMinuscula(d.motivoBaja)}).`] : [];
  switch (que) {
    case 'aplicativo':
      return activar
        ? [...volver, `Terminó el mantenimiento de ${nombre} y se probó que funciona.`, 'La versión nueva ya está instalada y probada.', ...(personas > 1 ? [`${personas} personas necesitan volver a usarlo.`] : []), 'Se revisó el incidente de seguridad y quedó cerrado.', 'Se dio de baja por error.', 'Pedido del área usuaria mediante memorando.']
        : [`Mantenimiento programado de ${nombre}.`, 'Se instala una versión nueva; vuelve al terminar.', 'Incidente de seguridad: se cierra mientras se revisa.', ...(personas ? [] : ['Nadie lo usa por ahora.']), 'Lo reemplaza otro sistema.', 'Terminó el contrato con el proveedor.', 'Pedido del área usuaria mediante memorando.'];
    case 'conexion':
      return activar
        ? [`El otro sistema ya responde y se puede usar ${nombre}.`, 'Terminó el mantenimiento del otro sistema.', 'Se corrigió la dirección y la clave.', 'Se renovó el convenio para compartir datos.', 'Se desactivó por error.']
        : [...(d.falla ? [`${nombre} falla y se revisa con el otro sistema.`] : []), 'El otro sistema está en mantenimiento.', 'Llegan datos con errores y se están revisando.', 'Se sospecha que la clave quedó expuesta.', 'Terminó el convenio para compartir datos.', 'Ya no se necesitan estos datos.'];
    case 'unidad':
      return activar
        ? [`${nombre} vuelve a funcionar.`, 'Se aprobó su reapertura por resolución.', 'Vuelve a tener personal asignado.', 'Se desactivó por error.']
        : [`${nombre} dejó de funcionar.`, 'Se unió con otra unidad por resolución.', 'Cambio en la estructura de la institución.', 'Ya no tiene personal asignado.', 'Se registró dos veces.'];
    case 'tipo':
      return activar
        ? [`Vuelven a ingresar personas como ${nombre}.`, 'Empieza una nueva convocatoria.', 'Pedido de la jefatura mediante memorando.', 'Se desactivó por error.']
        : [`Ya no ingresarán más personas como ${nombre}.`, 'Se usará otro tipo de usuario en su lugar.', 'Terminó la convocatoria.', 'Cambio en la política de ingreso.', 'Pedido de la jefatura mediante memorando.'];
    case 'opcion':
      return activar
        ? [`Se vuelve a usar ${nombre}.`, 'Cambió la norma y vuelve a corresponder.', 'Pedido de recursos humanos.', 'Se desactivó por error.']
        : [`Ya no se usa ${nombre}.`, 'Cambió la norma y ya no corresponde.', 'Se repite con otra opción.', 'Pedido de recursos humanos.', 'Se registró por error.'];
  }
}
