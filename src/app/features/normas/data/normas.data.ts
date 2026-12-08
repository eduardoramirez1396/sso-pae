import { Norma } from '../models/norma.model';

const norma = (id: string, tipo: string, numero: string, nombre: string, palabras: string, enlace = ''): Norma => ({
  id,
  tipo,
  numero,
  nombre,
  enlace,
  palabras: palabras.split(', '),
  // Nadie del área las ha confirmado todavía.
  estado: 'revisar',
  reemplazo: '',
});

// Los documentos que citan las reglas de ejemplo. No existen: por eso dicen que son ficticios.
const documento = (id: string, tipo: string, nombre: string, palabras: string, antes: string[] = []): Norma => ({
  ...norma(id, tipo, '', `${nombre} (dato ficticio)`, palabras),
  estado: 'vigente',
  ...(antes.length ? { antes: antes.map((x) => `${nombre}, ${x} (dato ficticio)`) } : {}),
});

// Normas públicas con las que empieza el catálogo.
export const NORMAS: Norma[] = [
  norma(
    'dleg-1062',
    'Decreto Legislativo',
    '1062',
    'Ley de Inocuidad de los Alimentos',
    'alimento, comida, dieta, ración, inocuidad, salubridad, lote, calidad',
    'https://www.senasa.gob.pe/senasa/wp-content/uploads/2017/09/DECRETO-LEG-1062.pdf',
  ),
  norma(
    'proc-006-2025',
    'Procedimiento',
    '006-2025-MIDIS/PAE',
    'Vigilancia y liberación de alimentos',
    'lote, liberación, inspección, recepción, calidad, bloqueo, retiro, vida útil, vencimiento',
  ),
  norma(
    'ds-007-98-sa',
    'Decreto Supremo',
    '007-98-SA',
    'Vigilancia y control sanitario de alimentos',
    'sanitario, temperatura, envase, transporte, traslado, vehículo, almacén, frío, registro sanitario',
  ),
  norma(
    'ds-034-2008-ag',
    'Decreto Supremo',
    '034-2008-AG',
    'Reglamento de la Ley de Inocuidad de los Alimentos',
    'alimento, inocuidad, lote, retiro, seguimiento',
    'https://www.senasa.gob.pe/senasa/descargasarchivos/2014/12/D.S.-034-2008-AG-Reglamento-de-la-Ley-de-INOCUIDAD.pdf',
  ),
  norma(
    'nt-001-2025',
    'Norma Técnica',
    '001-2025-MIDIS/PAE',
    'Contrataciones para las prestaciones del programa',
    'compra, comité, postulante, propuesta, proveedor, contratación, penalidad, pago, pagar, entrega, adenda',
  ),
  norma(
    'ley-32069',
    'Ley',
    '32069',
    'Ley General de Contrataciones Públicas',
    'contratación, impedimento, compra, proveedor, postulante, sanción',
    'https://www.gob.pe/institucion/oece/colecciones/45029-ley-n-32069-ley-general-de-contrataciones-publicas-y-su-reglamento',
  ),
  norma(
    'proc-008-2025',
    'Procedimiento',
    '008-2025-MIDIS/PAE',
    'Atención de alertas del servicio',
    'alerta, supervisión, incidencia, queja, visita, malestar',
  ),
  norma(
    'ley-29664',
    'Ley',
    '29664',
    'Sistema Nacional de Gestión del Riesgo de Desastres',
    'emergencia, desastre, niño, lluvia, huaico, friaje, sismo, camino',
  ),
  norma(
    'ds-074-2014-pcm',
    'Decreto Supremo',
    '074-2014-PCM',
    'Declaratoria de estado de emergencia',
    'emergencia, desastre, niño, lluvia, huaico, friaje',
    'https://ww3.vivienda.gob.pe/grd/normas/12%20DS%20N%C2%B0%20074-2014-PCM.pdf',
  ),
  norma(
    'dleg-1412',
    'Decreto Legislativo',
    '1412',
    'Ley de Gobierno Digital',
    'sistema, digital, seguridad, ingreso, contraseña, doble factor, clave',
  ),
  norma(
    'ley-29733',
    'Ley',
    '29733',
    'Ley de Protección de Datos Personales',
    'datos personales, privacidad, montos, usuario, ingreso, información',
  ),
  documento('ej-especificaciones', 'Otro documento', 'Especificaciones técnicas de alimentos', 'envase, vida útil, conservación'),
  documento('ej-recepcion', 'Protocolo', 'Protocolo de recepción de alimentos', 'recepción, recibir, temperatura'),
  documento('ej-raciones', 'Otro documento', 'Tabla de raciones', 'ración, kilos, cantidad'),
  documento('ej-compras', 'Manual', 'Manual de compras', 'postulante, propuesta, puntaje', [
    'evaluación de propuestas',
    'registro de participantes',
  ]),
  documento('ej-comites', 'Otro documento', 'Lineamientos de comités de compra', 'comité, quórum'),
  documento('ej-convocatoria', 'Bases', 'Bases de la convocatoria', 'convocatoria'),
  documento('ej-contrato', 'Contrato', 'Bases y contrato del proveedor', 'penalidad, pago, atraso'),
  documento('ej-plan', 'Otro documento', 'Plan anual de supervisión', 'visita, supervisión'),
  documento('ej-alertas', 'Protocolo', 'Protocolo de atención de alertas', 'alerta'),
  documento('ej-seguridad', 'Directiva', 'Directiva de seguridad de la información', 'contraseña, sesión'),
];
