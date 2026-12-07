import { DIA, isoLocal } from '@core/tiempo/fechas.util';
import { idRegla, SITUACION } from '@features/reglas/utils/contexto.util';
import { Ejemplo } from '../models/ejemplo.model';
import { caso, ejemplo, formula, item, itemO, si, siOtro } from '../utils/armar.util';
import { FRIAJE, NINO } from './situaciones.data';

const COMUN = { sistemas: ['sgi-web', 'app-campo'], dueno: 'Sede central · Unidad de Operaciones' };
const ALIMENTO = idRegla('ALI-01');
const VIDA_MINIMA = idRegla('ALI-02');
const RACION = idRegla('ALI-04');

export function alimentacion(ahora: number): Ejemplo[] {
  const dia = (d: number) => isoLocal(ahora + d * DIA);

  const caliente = item('Caliente', 'Se prepara en el colegio.', si('cocina', 'igual', 'Sí'), si('traslado', 'menorIgual', '2'));
  const frio = item(
    'Frío',
    'Necesita refrigeración hasta servirlo.',
    si('refrigeracion', 'igual', 'Sí'),
    si('traslado', 'menorIgual', '8'),
  );
  const vidaCaliente = item('1', '', si(ALIMENTO, 'alguno', 'Caliente'));
  const vidaFrio = item('3', '', si(ALIMENTO, 'alguno', 'Frío'));

  const cerca = { cocina: 'Sí', refrigeracion: 'Sí', traslado: '1' };
  const lejos = { cocina: 'No', refrigeracion: 'No', traslado: '14' };
  const llega = { entrega: dia(0), envase: 'Bueno', certificado: 'Sí' };

  return [
    ejemplo(
      ahora,
      'ALI-01',
      {
        ...COMUN,
        nombre: 'Tipo de alimento por colegio',
        descripcion: 'Caliente, frío o no perecible, según el colegio y el camino.',
        categoria: 'Planificación',
        salida: { nombre: 'Tipo de alimento', tipo: 'lista', opciones: ['Caliente', 'Frío', 'No perecible'] },
        sustento: 'Especificaciones técnicas de alimentos (dato ficticio).',
      },
      [
        { hace: 480, valor: 'No perecible', items: [caliente, frio] },
        {
          hace: 300,
          cambio: 'Se prevé qué enviar con El Niño y con friaje.',
          valor: 'No perecible',
          items: [
            item('No perecible', 'El camino puede cerrarse: se envía lo que aguanta.', si(SITUACION, 'alguno', NINO)),
            item('Caliente', 'Con friaje se prefiere comida caliente.', si(SITUACION, 'alguno', FRIAJE), si('cocina', 'igual', 'Sí')),
            caliente,
            frio,
          ],
        },
      ],
      [
        caso('Colegio en la ciudad', cerca),
        caso('Sin cocina, con refrigeración', { cocina: 'No', refrigeracion: 'Sí', traslado: '5' }),
        caso('Colegio lejano', lejos),
      ],
    ),
    ejemplo(
      ahora,
      'ALI-02',
      {
        ...COMUN,
        nombre: 'Vida útil mínima al entregar',
        descripcion: 'Cuántos días debe durar el alimento desde que llega.',
        categoria: 'Calidad',
        salida: { nombre: 'Vida útil mínima', tipo: 'numero', unidad: 'días' },
        sustento: 'Especificaciones técnicas de alimentos (dato ficticio).',
      },
      [
        { hace: 470, valor: '30', items: [vidaCaliente, vidaFrio] },
        {
          hace: 300,
          cambio: 'Se pide más duración y se agrega El Niño.',
          valor: '60',
          items: [
            item('120', 'Debe alcanzar hasta que se abra el camino.', si(SITUACION, 'alguno', NINO)),
            vidaCaliente,
            { ...vidaFrio, valor: '5' },
          ],
        },
      ],
      [caso('Colegio en la ciudad', cerca), caso('Colegio lejano', lejos)],
    ),
    ejemplo(
      ahora,
      'ALI-03',
      {
        ...COMUN,
        nombre: 'Recepción del alimento',
        descripcion: 'Si el colegio recibe, observa o rechaza lo que llega.',
        categoria: 'Calidad',
        salida: { nombre: 'Recepción', tipo: 'lista', opciones: ['Recibir', 'Observar', 'Rechazar'] },
        sustento: 'Protocolo de recepción de alimentos (dato ficticio).',
      },
      [
        {
          hace: 290,
          valor: 'Observar',
          formulas: [formula('f-vida', 'Días que le quedan', 'días', 0, ['mas', 'vencimiento'], ['dias', 'entrega'])],
          items: [
            itemO('Rechazar', 'No es seguro servirlo.', si('envase', 'alguno', 'Abierto'), si('certificado', 'igual', 'No')),
            item('Rechazar', 'Vence antes de lo permitido.', siOtro('f-vida', 'menor', VIDA_MINIMA)),
            item('Rechazar', 'Se perdió la cadena de frío.', si(ALIMENTO, 'alguno', 'Frío'), si('temperatura', 'mayor', '5')),
            item('Observar', 'Se recibe con acta.', si('envase', 'alguno', 'Golpeado')),
            item(
              'Recibir',
              '',
              si('envase', 'alguno', 'Bueno'),
              si('certificado', 'igual', 'Sí'),
              siOtro('f-vida', 'mayorIgual', VIDA_MINIMA),
            ),
          ],
        },
      ],
      [
        caso('Pan del día', { ...cerca, ...llega, vencimiento: dia(1), temperatura: '22' }),
        caso('Conservas', { ...lejos, ...llega, vencimiento: dia(200), temperatura: '24' }),
        caso('Conservas por vencer', { ...lejos, ...llega, vencimiento: dia(20), temperatura: '24' }),
        caso('Yogur sin frío', { cocina: 'No', refrigeracion: 'Sí', traslado: '5', ...llega, vencimiento: dia(12), temperatura: '14' }),
        caso('Caja golpeada', { ...lejos, ...llega, envase: 'Golpeado', vencimiento: dia(200), temperatura: '24' }),
      ],
    ),
    ejemplo(
      ahora,
      'ALI-04',
      {
        ...COMUN,
        nombre: 'Ración por estudiante',
        descripcion: 'Gramos al día según el nivel educativo.',
        categoria: 'Planificación',
        salida: { nombre: 'Ración', tipo: 'numero', unidad: 'gramos' },
        sustento: 'Tabla de raciones (dato ficticio).',
      },
      [
        {
          hace: 290,
          items: [
            item('100', '', si('nivel', 'alguno', 'Inicial')),
            item('150', '', si('nivel', 'alguno', 'Primaria')),
            item('200', '', si('nivel', 'alguno', 'Secundaria')),
          ],
        },
      ],
      [caso('Inicial', { nivel: 'Inicial' }), caso('Primaria', { nivel: 'Primaria' })],
    ),
    ejemplo(
      ahora,
      'ALI-05',
      {
        ...COMUN,
        nombre: 'Cantidad por entregar',
        descripcion: 'Kilos para cada colegio, con una reserva si hay riesgo.',
        categoria: 'Planificación',
        salida: { nombre: 'Cantidad', tipo: 'numero', unidad: 'kilos' },
        sustento: 'Tabla de raciones (dato ficticio).',
      },
      [
        {
          hace: 285,
          formula: 'f-kilos',
          formulas: [
            formula(
              'f-kilos',
              'Kilos del periodo',
              'kilos',
              1,
              ['mas', 'estudiantes'],
              ['por', 'dias-atencion'],
              ['por', RACION],
              ['entre', 1000],
            ),
            formula('f-reserva', 'Kilos con reserva', 'kilos', 1, ['mas', 'f-kilos'], ['porciento', 120]),
          ],
          items: [item('f-reserva', 'Lleva 20 % más por si se cierra el camino.', si(SITUACION, 'alguno', NINO))],
        },
      ],
      [
        caso('Primaria, 180 estudiantes', { nivel: 'Primaria', estudiantes: '180', 'dias-atencion': '20' }),
        caso('Inicial, 45 estudiantes', { nivel: 'Inicial', estudiantes: '45', 'dias-atencion': '20' }),
      ],
    ),
  ];
}
