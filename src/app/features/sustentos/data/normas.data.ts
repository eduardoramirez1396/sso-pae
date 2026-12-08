import { Norma } from '../models/norma.model';

// Normas públicas que suelen respaldar las reglas del programa. Antes de citarlas hay que ver si hay una versión más nueva.
export const NORMAS: Norma[] = [
  {
    cita: 'Procedimiento N.° 006-2025-MIDIS/PAE, vigilancia y liberación de alimentos',
    para: 'Lotes, inspección y liberación',
    temas: ['lote', 'liberac', 'inspecc', 'recepc', 'calidad', 'bloque', 'retir', 'vida util', 'vence', 'salubr'],
  },
  {
    cita: 'Decreto Legislativo N.° 1062, Ley de Inocuidad de los Alimentos',
    para: 'Alimentos seguros',
    temas: ['lote', 'inocu', 'salubr', 'alimento', 'bloque', 'retir', 'sanitari', 'calidad', 'muestr', 'servir'],
  },
  {
    cita: 'Decreto Supremo N.° 007-98-SA, vigilancia y control sanitario de alimentos',
    para: 'Control sanitario, registro y transporte',
    temas: ['sanitari', 'temperatura', 'envase', 'transporte', 'almacen', 'frio', 'calidad', 'lote', 'registro sanitario'],
  },
  {
    cita: 'Decreto Supremo N.° 034-2008-AG, reglamento de la Ley de Inocuidad de los Alimentos',
    para: 'Seguimiento y retiro de alimentos',
    temas: ['inocu', 'retir', 'lote', 'seguimiento', 'alimento'],
  },
  {
    cita: 'Norma Técnica N.° 001-2025-MIDIS/PAE, contrataciones para las prestaciones del programa',
    para: 'Comités, postores, contratos, penalidades y pagos',
    temas: [
      'compra',
      'comite',
      'postul',
      'propuesta',
      'proveedor',
      'contrat',
      'penalidad',
      'pago',
      'pagar',
      'valoriz',
      'entrega',
      'adenda',
    ],
  },
  {
    cita: 'Ley N.° 32069, Ley General de Contrataciones Públicas',
    para: 'Impedimentos y contrataciones del Estado',
    temas: ['contrat', 'impediment', 'compra', 'proveedor', 'postul', 'sancion'],
  },
  {
    cita: 'Procedimiento N.° 008-2025-MIDIS/PAE, atención de alertas del servicio',
    para: 'Alertas de los colegios',
    temas: ['alerta', 'supervis', 'incidencia', 'queja', 'visita', 'malestar'],
  },
  {
    cita: 'Ley N.° 29664, Sistema Nacional de Gestión del Riesgo de Desastres',
    para: 'Lluvias, friaje y otros desastres',
    temas: ['emergencia', 'desastre', 'nino', 'lluvia', 'huaico', 'friaje', 'sismo', 'camino'],
  },
  {
    cita: 'Decreto Supremo N.° 074-2014-PCM, declaratoria de estado de emergencia',
    para: 'Cuando se declara una emergencia',
    temas: ['emergencia', 'desastre', 'nino', 'lluvia', 'huaico', 'friaje'],
  },
  {
    cita: 'Decreto Legislativo N.° 1412, Ley de Gobierno Digital',
    para: 'Sistemas y servicios digitales',
    temas: ['sistema', 'digital', 'seguridad', 'ingreso', 'contrasena', 'doble factor', 'clave'],
  },
  {
    cita: 'Ley N.° 29733, Ley de Protección de Datos Personales',
    para: 'Quién puede ver datos de personas',
    temas: ['datos personales', 'quien ve', 'montos', 'privac', 'ingreso', 'usuario'],
  },
];
