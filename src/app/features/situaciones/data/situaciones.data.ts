import { Situacion } from '../models/situacion.model';

const situacion = (id: string, alcance: string, nombre: string, descripcion: string): Situacion => ({
  id,
  nombre,
  alcance,
  descripcion,
  activaciones: [],
});

// Las que pueden pasar. Cada regla dice en cuáles cambia su respuesta.
export const SITUACIONES: Situacion[] = [
  situacion('el-nino', 'lugar', 'Fenómeno de El Niño', 'Lluvias y huaicos que cierran caminos y retrasan las entregas.'),
  situacion('friaje', 'lugar', 'Friaje', 'Bajas temperaturas en zonas altas.'),
  situacion('emergencia-sanitaria', 'lugar', 'Emergencia sanitaria', 'Brotes o cuarentenas que cambian la atención.'),
  situacion('huaico', 'lugar', 'Huaico', 'El camino queda tapado y no se puede pasar.'),
  situacion('bloqueo-vias', 'lugar', 'Paro o bloqueo de vías', 'No hay paso por una protesta o un paro.'),
  situacion('sismo', 'lugar', 'Sismo', 'Daños en caminos, almacenes o colegios.'),
  situacion(
    'lote-bloqueado',
    'lote',
    'Lote bloqueado',
    'No pasó la inspección o hay una alerta de salubridad: no se recibe, no se sirve y no se paga.',
  ),
  situacion('producto-retirado', 'lote', 'Producto retirado', 'El fabricante o la autoridad pide devolverlo.'),
  situacion('cadena-frio', 'lote', 'Cadena de frío rota', 'El alimento refrigerado pasó la temperatura permitida.'),
  situacion('proveedor-suspendido', 'proveedor', 'Proveedor suspendido', 'Tiene una sanción o perdió una autorización.'),
  situacion('vehiculo-malogrado', 'proveedor', 'Vehículo malogrado', 'El proveedor no tiene en qué repartir.'),
  situacion('registro-vencido', 'proveedor', 'Registro sanitario vencido', 'El proveedor no puede entregar hasta renovarlo.'),
  situacion('sin-clases', 'colegio', 'Suspensión de clases', 'El colegio no atiende por unos días y la entrega se reprograma.'),
  situacion('sin-agua', 'colegio', 'Colegio sin agua', 'No se puede cocinar ni lavar.'),
  situacion('sin-luz', 'colegio', 'Colegio sin luz', 'No funciona la refrigeración.'),
  situacion('mudanza', 'colegio', 'Colegio en mudanza', 'Atiende en otro local por un tiempo.'),
  situacion('intoxicacion', 'colegio', 'Alerta de intoxicación', 'Estudiantes con malestar después de comer.'),
];
