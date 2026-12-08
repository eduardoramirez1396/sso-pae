import { SITUACION } from '@features/reglas/utils/contexto.util';
import { Ejemplo } from '../models/ejemplo.model';
import { caso, ejemplo, formula, item, itemO, si } from '../utils/armar.util';
import { LOTE, LOTE_MALO, NINO, SANITARIA } from './situaciones.data';

const COMUN = { sistemas: ['sgi-web', 'app-campo'], dueno: 'Sede central · Unidad de Supervisión' };

export function supervision(ahora: number): Ejemplo[] {
  const salud = itemO('2', 'Avisar también a la red de salud.', si('tipo-alerta', 'alguno', 'Salud'), si('afectados', 'mayorIgual', '20'));
  const plazos = [
    item('12', '', si(SITUACION, 'alguno', SANITARIA)),
    item('24', '', si('tipo-alerta', 'alguno', 'Calidad del alimento')),
    item('48', '', si('tipo-alerta', 'alguno', 'Entrega')),
  ];
  return [
    ejemplo(
      ahora,
      'SUP-01',
      {
        ...COMUN,
        nombre: 'Plazo para atender una alerta',
        descripcion: 'Horas para responder, según qué pasó y a cuántos afecta.',
        categoria: 'Alertas',
        salida: { nombre: 'Plazo', tipo: 'numero', unidad: 'horas' },
        sustento: 'Protocolo de atención de alertas (dato ficticio).',
      },
      [
        { hace: 150, valor: '72', items: [salud, ...plazos] },
        {
          hace: 60,
          cambio: 'Se responde antes si el lote está bloqueado.',
          valor: '72',
          items: [salud, item('4', 'El alimento puede estar ya en el colegio.', si(SITUACION, 'alguno', LOTE)), ...plazos],
        },
      ],
      [
        caso('Malestar en 3 estudiantes', { 'tipo-alerta': 'Salud', afectados: '3' }),
        caso('No llegó el alimento', { 'tipo-alerta': 'Entrega', afectados: '0' }),
        caso('Conserva hinchada', { 'tipo-alerta': 'Calidad del alimento', afectados: '0', 'en:lote': LOTE_MALO }),
        caso('Cocina sin agua', { 'tipo-alerta': 'Infraestructura', afectados: '0' }),
      ],
    ),
    ejemplo(
      ahora,
      'SUP-02',
      {
        ...COMUN,
        nombre: 'Prioridad de visita',
        descripcion: 'Qué colegios se visitan primero.',
        categoria: 'Visitas',
        salida: { nombre: 'Prioridad', tipo: 'lista', opciones: ['Alta', 'Media', 'Baja'] },
        sustento: 'Plan anual de supervisión (dato ficticio).',
      },
      [
        {
          hace: 3,
          estado: 'borrador',
          valor: 'Baja',
          formulas: [
            formula('f-riesgo', 'Puntos de riesgo', 'puntos', 0, ['mas', 'alertas-abiertas'], ['por', 15], ['mas', 'dias-sin-visita']),
          ],
          items: [
            item('Alta', 'Colegio en zona afectada.', si(SITUACION, 'alguno', NINO), si('alertas-abiertas', 'mayorIgual', '1')),
            item('Alta', '', si('f-riesgo', 'mayorIgual', '90')),
            item('Media', '', si('f-riesgo', 'mayorIgual', '45')),
          ],
        },
      ],
      [
        caso('Cuatro alertas', { 'alertas-abiertas': '4', 'dias-sin-visita': '35' }),
        caso('Una alerta', { 'alertas-abiertas': '1', 'dias-sin-visita': '40' }),
        caso('Sin alertas', { 'alertas-abiertas': '0', 'dias-sin-visita': '10' }),
      ],
    ),
  ];
}
