import { DefinicionDato } from '../models/dato.model';
import { IdeaRegla } from '../models/idea.model';

export type Idea = IdeaRegla & { nombre: string; salida: DefinicionDato };

const lista = (nombre: string, ...opciones: string[]): DefinicionDato => ({ nombre, tipo: 'lista', opciones });
const numero = (nombre: string, unidad: string): DefinicionDato => ({ nombre, tipo: 'numero', unidad });
const siNo = (nombre: string): DefinicionDato => ({ nombre, tipo: 'sino' });

// Se ofrecen si el proceso o el nombre de la regla dicen alguna de estas palabras, o una de su misma familia.
export const IDEAS_POR_TEMA: { temas: string[]; ideas: Idea[] }[] = [
  {
    temas: ['alimento', 'ración', 'cocina', 'menú', 'comida', 'dieta', 'alergia'],
    ideas: [
      {
        nombre: 'Temperatura al recibir',
        para: 'Dice si el alimento llegó a una temperatura segura.',
        tipo: 'tabla',
        salida: siNo('Temperatura correcta'),
      },
      {
        nombre: 'Días para cambiar un lote',
        para: 'Cuántos días tiene el proveedor para reponer un lote retirado.',
        tipo: 'parametro',
        salida: numero('Días para cambiarlo', 'días'),
      },
      {
        nombre: 'Alimento para una dieta especial',
        para: 'Qué estudiantes reciben un alimento distinto por su salud.',
        tipo: 'tabla',
        salida: lista('Alimento', 'Regular', 'Dieta especial'),
      },
    ],
  },
  {
    temas: ['compra', 'postular', 'comité', 'propuesta', 'contrato'],
    ideas: [
      {
        nombre: 'Documentos para postular',
        para: 'Dice si al proveedor le falta algún documento.',
        tipo: 'tabla',
        salida: lista('Documentos', 'Completos', 'Incompletos'),
      },
      {
        nombre: 'Plazo para corregir observaciones',
        para: 'Cuántos días tiene el proveedor para corregir su propuesta.',
        tipo: 'parametro',
        salida: numero('Plazo', 'días'),
      },
      {
        nombre: 'Puntaje total',
        para: 'Suma los puntos de precio y de experiencia.',
        tipo: 'formula',
        salida: numero('Puntaje total', 'puntos'),
      },
    ],
  },
  {
    temas: ['pago', 'pagar', 'penalidad', 'factura', 'valorización'],
    ideas: [
      {
        nombre: 'Tope de penalidades',
        para: 'Hasta cuánto se puede descontar a un proveedor.',
        tipo: 'parametro',
        salida: numero('Tope', '%'),
      },
      {
        nombre: 'Documentos para pagar',
        para: 'Dice si el expediente está completo para pagarse.',
        tipo: 'tabla',
        salida: lista('Expediente', 'Completo', 'Observado'),
      },
      {
        nombre: 'Plazo para pagar',
        para: 'Cuántos días hay para pagar desde la conformidad.',
        tipo: 'parametro',
        salida: numero('Plazo', 'días'),
      },
    ],
  },
  {
    temas: ['supervisión', 'visita', 'alerta', 'campo', 'monitoreo', 'inspección'],
    ideas: [
      {
        nombre: 'Visitas por colegio',
        para: 'Cuántas visitas le tocan a cada colegio en el año.',
        tipo: 'tabla',
        salida: numero('Visitas', 'visitas'),
      },
      {
        nombre: 'A quién se avisa',
        para: 'Quién recibe el aviso, según lo grave que sea.',
        tipo: 'tabla',
        salida: lista('Se avisa a', 'Supervisor', 'Jefe de unidad', 'Sede central'),
      },
      {
        nombre: 'Cuándo volver a visitar',
        para: 'A los cuántos días se regresa si hubo observaciones.',
        tipo: 'tabla',
        salida: numero('Días para volver', 'días'),
      },
    ],
  },
  {
    temas: ['seguridad', 'ingreso', 'contraseña', 'acceso', 'cuenta'],
    ideas: [
      {
        nombre: 'Días para cambiar la contraseña',
        para: 'Cada cuánto se pide una contraseña nueva.',
        tipo: 'parametro',
        salida: numero('Días de la contraseña', 'días'),
      },
      {
        nombre: 'Minutos sin uso',
        para: 'Cuánto se espera antes de cerrar la sesión.',
        tipo: 'tabla',
        salida: numero('Minutos sin uso', 'minutos'),
      },
      {
        nombre: 'Ingreso desde fuera de la red',
        para: 'Quién puede entrar desde su casa o desde el campo.',
        tipo: 'tabla',
        salida: siNo('Puede ingresar'),
      },
    ],
  },
  {
    temas: ['almacén', 'transporte', 'traslado', 'ruta', 'vehículo', 'viaje', 'carga', 'inventario', 'distribución'],
    ideas: [
      {
        nombre: 'Vehículo para la ruta',
        para: 'Qué vehículo corresponde, según el camino y la carga.',
        tipo: 'tabla',
        salida: lista('Vehículo', 'Camión', 'Camioneta', 'Bote'),
      },
      {
        nombre: 'Viajes necesarios',
        para: 'Cuántos viajes hacen falta para llevar toda la carga.',
        tipo: 'formula',
        salida: numero('Viajes', 'viajes'),
      },
      {
        nombre: 'Cantidad mínima en almacén',
        para: 'Desde qué cantidad hay que pedir más.',
        tipo: 'parametro',
        salida: numero('Cantidad mínima', 'kilos'),
      },
    ],
  },
  {
    temas: ['personal', 'capacitación', 'beca', 'trabajador', 'vacaciones', 'empleado'],
    ideas: [
      {
        nombre: 'Quién debe capacitarse',
        para: 'A quién le toca el curso, según su puesto.',
        tipo: 'tabla',
        salida: lista('Capacitación', 'Obligatoria', 'Opcional'),
      },
      {
        nombre: 'Nota mínima para aprobar',
        para: 'Con qué nota se aprueba.',
        tipo: 'parametro',
        salida: numero('Nota mínima', 'puntos'),
      },
      {
        nombre: 'Requisitos del puesto',
        para: 'Dice si la persona cumple lo que pide el puesto.',
        tipo: 'tabla',
        salida: siNo('Cumple'),
      },
    ],
  },
];

// Para cualquier otro proceso.
export const IDEAS_GENERALES: Idea[] = [
  {
    nombre: 'Quién puede registrar',
    para: 'Decide quién puede hacer el registro, según su rol.',
    tipo: 'tabla',
    salida: siNo('Puede registrar'),
  },
  {
    nombre: 'Plazo para atender',
    para: 'Cuántos días hay para dar una respuesta.',
    tipo: 'parametro',
    salida: numero('Plazo', 'días'),
  },
  {
    nombre: 'Prioridad del caso',
    para: 'Qué casos se atienden primero.',
    tipo: 'tabla',
    salida: lista('Prioridad', 'Alta', 'Media', 'Baja'),
  },
  {
    nombre: 'Cuándo se pide aprobación',
    para: 'En qué casos tiene que aprobarlo otra persona.',
    tipo: 'tabla',
    salida: siNo('Necesita aprobación'),
  },
];
