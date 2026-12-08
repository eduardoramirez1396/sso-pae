import { DIA, isoLocal } from '@core/tiempo/fechas.util';
import { Ejemplo } from '../models/ejemplo.model';
import { SITUACION } from '@features/reglas/utils/contexto.util';
import { caso, ejemplo, formula, item, itemO, si, siOtro } from '../utils/armar.util';
import { PROVEEDOR, PROVEEDOR_MALO } from './situaciones.data';

const DUENO = 'Sede central · Unidad de Compras';

export function compras(ahora: number): Ejemplo[] {
  const anio = new Date(ahora).getFullYear();
  const dia = (d: number) => isoLocal(ahora + d * DIA);
  const hoy = dia(0);

  const postulante = {
    postulacion: hoy,
    sanciones: 'No',
    'trabaja-proveedor': 'No',
    'familiar-postor': 'No',
    provincia: 'Lambayeque',
    'provincia-comite': 'Lambayeque',
    representa: 'Padres de familia',
  };
  const proveedor = {
    registro: 'Aprobado',
    rnp: 'Sí',
    impedimentos: 'No',
    presentacion: dia(-1),
    cierre: dia(3),
    'capacidad-maxima': '2000000',
    'contratos-vigentes': '1200000',
    'monto-propuesta': '650000',
  };

  const disponible = formula(
    'f-disponible',
    'Capacidad disponible',
    'soles',
    2,
    ['mas', 'capacidad-maxima'],
    ['menos', 'contratos-vigentes'],
    ['minimo', 0],
  );
  const postular = [
    item('Fuera de plazo', 'La convocatoria ya cerró.', siOtro('presentacion', 'mayor', 'cierre')),
    item(
      'Supera su capacidad',
      'El monto es mayor que su capacidad disponible.',
      si('registro', 'alguno', 'Aprobado'),
      siOtro('monto-propuesta', 'mayor', 'f-disponible'),
    ),
    item(
      'Puede postular',
      '',
      si('registro', 'alguno', 'Aprobado'),
      si('rnp', 'igual', 'Sí'),
      si('impedimentos', 'igual', 'No'),
      siOtro('presentacion', 'menorIgual', 'cierre'),
      siOtro('monto-propuesta', 'menorIgual', 'f-disponible'),
    ),
  ];

  return [
    ejemplo(
      ahora,
      'COM-01',
      {
        nombre: 'Miembro de comité de compra',
        descripcion: 'Quién califica y con qué participación.',
        categoria: 'Comités',
        sistemas: ['cgc-web'],
        salida: { nombre: 'Participación', tipo: 'lista', opciones: ['Titular', 'Suplente', 'No puede participar'] },
        hasta: `${anio + 1}-12-31`,
        sustento: 'Lineamientos de comités de compra (dato ficticio).',
        dueno: DUENO,
      },
      [
        {
          hace: 1,
          estado: 'borrador',
          pedida: true,
          valor: 'No puede participar',
          formulas: [formula('f-edad', 'Edad al postular', 'años', 0, ['mas', 'postulacion'], ['anios', 'nacimiento'])],
          items: [
            itemO(
              'No puede participar',
              'Tiene un impedimento para integrar el comité.',
              si('sanciones', 'igual', 'Sí'),
              si('trabaja-proveedor', 'igual', 'Sí'),
              si('familiar-postor', 'igual', 'Sí'),
            ),
            item('No puede participar', 'Debe ser mayor de edad.', si('f-edad', 'menor', '18')),
            item(
              'Titular',
              '',
              siOtro('provincia', 'igual', 'provincia-comite'),
              si('representa', 'alguno', 'Padres de familia', 'Municipalidad', 'Red de salud'),
              si('grado', 'alguno', 'Técnico', 'Bachiller', 'Titulado'),
              si('postulacion', 'menorIgual', `${anio + 1}-06-30`),
            ),
            item('Suplente', 'Queda como reemplazo del titular.', siOtro('provincia', 'igual', 'provincia-comite')),
          ],
        },
      ],
      [
        caso('Rosa', { ...postulante, nacimiento: `${anio - 34}-03-12`, grado: 'Titulado' }),
        caso('Julio', { ...postulante, nacimiento: `${anio - 22}-01-20`, grado: 'Secundaria' }),
        caso('Elena', { ...postulante, nacimiento: `${anio - 16}-05-08`, grado: 'Secundaria' }),
        caso('Saúl', { ...postulante, nacimiento: `${anio - 41}-02-02`, grado: 'Bachiller', 'familiar-postor': 'Sí' }),
      ],
    ),
    ejemplo(
      ahora,
      'COM-02',
      {
        nombre: 'Quién puede postular',
        descripcion: 'Si un proveedor puede presentar su propuesta.',
        categoria: 'Convocatorias',
        sistemas: ['portal-proveedores'],
        salida: {
          nombre: 'Postulación',
          tipo: 'lista',
          opciones: ['Puede postular', 'Supera su capacidad', 'Fuera de plazo', 'No puede postular'],
        },
        sustento: 'Manual de compras, registro de participantes (dato ficticio).',
        dueno: DUENO,
      },
      [
        { hace: 120, valor: 'No puede postular', formulas: [disponible], items: postular },
        {
          hace: 45,
          cambio: 'Un proveedor suspendido no postula.',
          valor: 'No puede postular',
          formulas: [disponible],
          items: [item('No puede postular', 'Está suspendido.', si(SITUACION, 'alguno', PROVEEDOR)), ...postular],
        },
      ],
      [
        caso('Proveedor al día', proveedor),
        caso('Muchos contratos', { ...proveedor, 'contratos-vigentes': '1700000' }),
        caso('Llegó tarde', { ...proveedor, presentacion: dia(0), cierre: dia(-2) }),
        caso('Registro observado', { ...proveedor, registro: 'Observado' }),
        caso('Suspendido', { ...proveedor, 'en:proveedor': PROVEEDOR_MALO }),
      ],
    ),
    ejemplo(
      ahora,
      'COM-03',
      {
        nombre: 'Quién ve los montos de las propuestas',
        descripcion: 'Los montos se guardan ocultos hasta la apertura económica.',
        categoria: 'Acceso a la información',
        sistemas: ['cgc-web', 'portal-proveedores'],
        salida: { nombre: 'Montos', tipo: 'lista', opciones: ['Visible', 'Oculto'] },
        sustento: 'Manual de compras, evaluación de propuestas (dato ficticio).',
        dueno: DUENO,
      },
      [
        {
          hace: 120,
          valor: 'Oculto',
          items: [
            item('Visible', 'Es su propuesta.', si('propuesta-propia', 'igual', 'Sí')),
            item(
              'Visible',
              '',
              si('perfil', 'alguno', 'Miembro de CGC', 'Unidad de Compras'),
              si('etapa', 'alguno', 'Apertura económica', 'Adjudicación'),
            ),
            item('Visible', 'El resultado ya es público.', si('etapa', 'alguno', 'Adjudicación')),
          ],
        },
      ],
      [
        caso('Comité, evaluación técnica', { perfil: 'Miembro de CGC', etapa: 'Evaluación técnica', 'propuesta-propia': 'No' }),
        caso('Comité, apertura económica', { perfil: 'Miembro de CGC', etapa: 'Apertura económica', 'propuesta-propia': 'No' }),
        caso('Otro proveedor', { perfil: 'Proveedor', etapa: 'Apertura económica', 'propuesta-propia': 'No' }),
        caso('El mismo proveedor', { perfil: 'Proveedor', etapa: 'Convocatoria', 'propuesta-propia': 'Sí' }),
      ],
    ),
    ejemplo(
      ahora,
      'COM-04',
      {
        nombre: 'Quién ve las postulaciones',
        descripcion: 'Qué postulaciones aparecen en la lista de cada persona.',
        categoria: 'Acceso a la información',
        sistemas: ['cgc-web', 'portal-proveedores'],
        salida: { nombre: 'Postulaciones', tipo: 'lista', opciones: ['Todas', 'Las de su comité', 'Solo la suya', 'Ninguna'] },
        sustento: 'Manual de compras, evaluación de propuestas (dato ficticio).',
        dueno: DUENO,
      },
      [
        {
          hace: 2,
          estado: 'aprobada',
          valor: 'Ninguna',
          items: [
            item('Todas', '', si('perfil', 'alguno', 'Unidad de Compras')),
            item(
              'Las de su comité',
              '',
              si('perfil', 'alguno', 'Miembro de CGC'),
              siOtro('comite-persona', 'igual', 'comite-convocatoria'),
            ),
            item('Solo la suya', '', si('perfil', 'alguno', 'Proveedor')),
          ],
        },
      ],
      [
        caso('Su comité', { perfil: 'Miembro de CGC', 'comite-persona': 'CGC Piura 1', 'comite-convocatoria': 'CGC Piura 1' }),
        caso('Otro comité', { perfil: 'Miembro de CGC', 'comite-persona': 'CGC Piura 1', 'comite-convocatoria': 'CGC Cusco 1' }),
        caso('Proveedor', { perfil: 'Proveedor', 'comite-convocatoria': 'CGC Piura 1' }),
      ],
    ),
    ejemplo(
      ahora,
      'COM-05',
      {
        tipo: 'formula',
        nombre: 'Puntaje por precio',
        descripcion: 'La propuesta más barata saca 100 y las demás en proporción.',
        categoria: 'Evaluación',
        sistemas: ['cgc-web'],
        salida: { nombre: 'Puntaje', tipo: 'numero', unidad: 'puntos' },
        sustento: 'Bases de la convocatoria (dato ficticio).',
        dueno: DUENO,
      },
      [
        {
          hace: 120,
          formula: 'f-puntaje',
          formulas: [formula('f-puntaje', 'Puntaje', 'puntos', 2, ['mas', 'menor-monto'], ['entre', 'monto-propuesta'], ['por', 100])],
        },
      ],
      [
        caso('La más barata', { 'menor-monto': '580000', 'monto-propuesta': '580000' }),
        caso('La segunda', { 'menor-monto': '580000', 'monto-propuesta': '650000' }),
      ],
    ),
    ejemplo(
      ahora,
      'COM-06',
      {
        tipo: 'formula',
        nombre: 'Precio por ración de la propuesta',
        descripcion: 'El monto repartido entre las raciones, sin redondear.',
        categoria: 'Evaluación',
        sistemas: ['cgc-web'],
        salida: { nombre: 'Precio por ración', tipo: 'numero', unidad: 'soles' },
        sustento: 'Bases de la convocatoria (dato ficticio).',
        dueno: DUENO,
      },
      [
        {
          hace: 110,
          formula: 'f-precio',
          formulas: [
            {
              ...formula(
                'f-precio',
                'Monto entre raciones',
                'soles',
                2,
                ['mas', 'monto-propuesta'],
                ['entre', 'estudiantes'],
                ['entre', 'dias-atencion'],
              ),
              corta: true,
            },
          ],
        },
      ],
      [
        caso('Primaria', { 'monto-propuesta': '26960.4', estudiantes: '180', 'dias-atencion': '20' }),
        caso('Exacto', { 'monto-propuesta': '26928', estudiantes: '180', 'dias-atencion': '20' }),
      ],
    ),
  ];
}
