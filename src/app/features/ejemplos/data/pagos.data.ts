import { DIA, isoLocal } from '@core/tiempo/fechas.util';
import { ItemRegla } from '@features/reglas/models/regla.model';
import { idRegla, SITUACION } from '@features/reglas/utils/contexto.util';
import { unir } from '@features/reglas/utils/valor.util';
import { Ejemplo } from '../models/ejemplo.model';
import { caso, ejemplo, formula, item, si } from '../utils/armar.util';
import { LOTE, LOTE_MALO, NINO } from './situaciones.data';

const COMUN = {
  categoria: 'Valorización',
  sistemas: ['sgi-web', 'cgc-web'],
  sustento: 'Bases y contrato del proveedor (dato ficticio).',
  dueno: 'Sede central · Unidad de Operaciones',
};
const VALOR = idRegla('PAG-01');
const PENALIDAD = idRegla('PAG-02');

const SIEMPRE = ['Factura', 'Guía de remisión', 'Acta de entrega'];

export function pagos(ahora: number): Ejemplo[] {
  const dia = (d: number) => isoLocal(ahora + d * DIA);

  const retraso = formula('f-retraso', 'Días de retraso', 'días', 0, ['mas', 'entrega'], ['dias', 'programada'], ['minimo', 0]);
  const tope = formula('f-tope', 'Penalidad máxima', 'soles', 2, ['mas', VALOR], ['porciento', 10]);
  const penalidad = (id: string, nombre: string, factor: number) =>
    formula(
      id,
      nombre,
      'soles',
      2,
      ['mas', 'f-tope'],
      ['entre', factor],
      ['entre', 'plazo-entrega'],
      ['por', 'f-retraso'],
      ['tope', 'f-tope'],
    );
  const corto = penalidad('f-corto', 'Penalidad con plazo corto', 0.4);
  const justificado = item('0', 'El retraso no es culpa del proveedor.', si('justificado', 'igual', 'Sí'));
  const sinCulpa: ItemRegla = {
    ...justificado,
    union: 'o',
    condiciones: [...justificado.condiciones, si(SITUACION, 'alguno', NINO)],
  };

  const porPagar = formula(
    'f-pagar',
    'Monto por pagar',
    'soles',
    2,
    ['mas', VALOR],
    ['menos', PENALIDAD],
    ['menos', 'deducciones'],
    ['minimo', 0],
  );

  const plazo = (n: number) => formula('f-limite', 'Entrega más el plazo', '', 0, ['mas', 'entrega'], ['masHabiles', n]);

  const valor = { estudiantes: '180', 'dias-atencion': '20', 'precio-racion': '3.5' };
  const aTiempo = { ...valor, 'plazo-entrega': '30', programada: dia(-10), entrega: dia(-10), justificado: 'No' };
  const tarde = { ...aTiempo, entrega: dia(-6) };

  return [
    ejemplo(
      ahora,
      'PAG-01',
      {
        ...COMUN,
        tipo: 'formula',
        nombre: 'Valor de la entrega',
        descripcion: 'Lo que vale una entrega antes de descuentos.',
        salida: { nombre: 'Valor de la entrega', tipo: 'numero', unidad: 'soles' },
      },
      [
        {
          hace: 460,
          formula: 'f-valor',
          formulas: [
            formula(
              'f-valor',
              'Estudiantes por días por precio',
              'soles',
              2,
              ['mas', 'estudiantes'],
              ['por', 'dias-atencion'],
              ['por', 'precio-racion'],
            ),
          ],
        },
      ],
      [caso('Primaria, un mes', valor)],
    ),
    ejemplo(
      ahora,
      'PAG-02',
      {
        ...COMUN,
        nombre: 'Penalidad por retraso',
        descripcion: 'Cuánto se descuenta por cada día, sin pasar del 10 %.',
        salida: { nombre: 'Penalidad', tipo: 'numero', unidad: 'soles' },
      },
      [
        { hace: 455, formula: 'f-corto', formulas: [retraso, tope, corto], items: [justificado] },
        {
          hace: 300,
          cambio: 'No se penaliza con El Niño y se separan los plazos largos.',
          formula: 'f-largo',
          formulas: [retraso, tope, corto, penalidad('f-largo', 'Penalidad con plazo largo', 0.25)],
          items: [sinCulpa, item('f-corto', '', si('plazo-entrega', 'menorIgual', '60'))],
        },
      ],
      [
        caso('A tiempo', aTiempo),
        caso('Cuatro días tarde', tarde),
        caso('Un mes tarde', { ...aTiempo, programada: dia(-40), entrega: dia(-8) }),
        caso('Retraso justificado', { ...tarde, justificado: 'Sí' }),
      ],
    ),
    ejemplo(
      ahora,
      'PAG-03',
      {
        ...COMUN,
        tipo: 'formula',
        nombre: 'Monto por pagar',
        descripcion: 'Valor de la entrega menos penalidad y deducciones.',
        salida: { nombre: 'Monto por pagar', tipo: 'numero', unidad: 'soles' },
      },
      [
        { hace: 450, formula: 'f-pagar', formulas: [porPagar] },
        {
          hace: 58,
          tipo: 'tabla',
          cambio: 'No se paga un lote bloqueado.',
          formula: 'f-pagar',
          formulas: [porPagar],
          items: [item('0', 'El pago espera hasta que se libere el lote.', si(SITUACION, 'alguno', LOTE))],
        },
      ],
      [
        caso('A tiempo', { ...aTiempo, deducciones: '0' }),
        caso('Cuatro días tarde', { ...tarde, deducciones: '150' }),
        caso('Del lote bloqueado', { ...aTiempo, deducciones: '0', 'en:lote': LOTE_MALO }),
      ],
    ),
    ejemplo(
      ahora,
      'PAG-04',
      {
        ...COMUN,
        tipo: 'formula',
        nombre: 'Fecha límite del expediente de pago',
        descripcion: 'Hasta cuándo el proveedor presenta su expediente.',
        salida: { nombre: 'Fecha límite', tipo: 'fecha' },
        manda: 'firma',
      },
      [
        { hace: 440, formula: 'f-limite', formulas: [plazo(10)] },
        { hace: 200, cambio: 'Se acorta el plazo para los contratos nuevos.', formula: 'f-limite', formulas: [plazo(5)] },
      ],
      [
        caso('Antes de Fiestas Patrias', { firma: dia(-150), entrega: '2026-07-22', 'en:lugar': 'UT Cusco' }),
        caso('Mismo día, contrato anterior', { firma: dia(-300), entrega: '2026-07-22', 'en:lugar': 'UT Cusco' }),
        caso('Noviembre en Amazonas', { firma: dia(-150), entrega: '2026-11-11', 'en:lugar': 'UT Amazonas' }),
        caso('Noviembre en Piura', { firma: dia(-150), entrega: '2026-11-11', 'en:lugar': 'UT Piura' }),
      ],
    ),
    ejemplo(
      ahora,
      'PAG-05',
      {
        ...COMUN,
        nombre: 'Documentos del expediente de pago',
        descripcion: 'Lo que el proveedor debe adjuntar para cobrar.',
        salida: {
          nombre: 'Documentos',
          tipo: 'lista',
          opciones: [...SIEMPRE, 'Sustento del retraso', 'Nota de crédito'],
          varias: true,
        },
      },
      [
        {
          hace: 180,
          valor: unir(SIEMPRE),
          items: [
            item(unir([...SIEMPRE, 'Sustento del retraso']), '', si('justificado', 'igual', 'Sí')),
            item(unir([...SIEMPRE, 'Nota de crédito']), 'La nota de crédito es por la penalidad.', si(PENALIDAD, 'mayor', '0')),
          ],
        },
      ],
      [caso('A tiempo', aTiempo), caso('Cuatro días tarde', tarde), caso('Retraso justificado', { ...tarde, justificado: 'Sí' })],
    ),
  ];
}
