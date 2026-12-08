import { Dato } from '@features/reglas/models/dato.model';

const PROVINCIAS = ['Chiclayo', 'Ferreñafe', 'Lambayeque'];
const COMITES = ['CGC Amazonas 1', 'CGC Amazonas 2', 'CGC Cusco 1', 'CGC Piura 1'];

const lista = (id: string, nombre: string, ...opciones: string[]): Dato => ({ id, nombre, tipo: 'lista', opciones });
const numero = (id: string, nombre: string, unidad?: string): Dato => ({ id, nombre, tipo: 'numero', ...(unidad ? { unidad } : {}) });
const fecha = (id: string, nombre: string): Dato => ({ id, nombre, tipo: 'fecha' });
const sino = (id: string, nombre: string): Dato => ({ id, nombre, tipo: 'sino' });

export const DATOS: Dato[] = [
  // Seguridad
  lista('tipo-usuario', 'Tipo de usuario', 'Personal del PAE', 'Personal en campo', 'Proveedor', 'Miembro de CGC'),
  // Compras: la persona
  numero('edad', 'Edad', 'años'),
  fecha('nacimiento', 'Fecha de nacimiento'),
  lista('sexo', 'Sexo', 'Hombre', 'Mujer'),
  lista('provincia', 'Provincia', ...PROVINCIAS),
  lista('provincia-comite', 'Provincia del comité', ...PROVINCIAS),
  lista('grado', 'Grado académico', 'Secundaria', 'Técnico', 'Bachiller', 'Titulado'),
  lista('representa', 'A quién representa', 'Padres de familia', 'Institución educativa', 'Municipalidad', 'Red de salud'),
  fecha('postulacion', 'Fecha de postulación'),
  sino('sanciones', 'Tiene sanciones'),
  sino('trabaja-proveedor', 'Trabaja para un proveedor'),
  sino('familiar-postor', 'Es familiar de un postor'),
  // Compras: la propuesta
  lista('registro', 'Registro de participante', 'Aprobado', 'En evaluación', 'Observado', 'Vencido'),
  sino('rnp', 'RNP vigente'),
  sino('impedimentos', 'Tiene impedimentos'),
  fecha('presentacion', 'Fecha de presentación'),
  fecha('cierre', 'Cierre de la convocatoria'),
  numero('capacidad-maxima', 'Capacidad máxima de contratación', 'soles'),
  numero('contratos-vigentes', 'Contratos vigentes', 'soles'),
  numero('monto-propuesta', 'Monto de la propuesta', 'soles'),
  numero('menor-monto', 'Menor monto propuesto', 'soles'),
  lista('perfil', 'Perfil', 'Proveedor', 'Miembro de CGC', 'Unidad de Compras', 'Veedor'),
  lista('etapa', 'Etapa de la convocatoria', 'Convocatoria', 'Evaluación técnica', 'Apertura económica', 'Adjudicación'),
  sino('propuesta-propia', 'Es su propia propuesta'),
  lista('comite-persona', 'Comité de la persona', ...COMITES),
  lista('comite-convocatoria', 'Comité de la convocatoria', ...COMITES),
  // Alimentación
  sino('cocina', 'Cocina equipada'),
  sino('refrigeracion', 'Tiene refrigeración'),
  numero('traslado', 'Tiempo de traslado', 'horas'),
  fecha('entrega', 'Fecha de entrega'),
  fecha('vencimiento', 'Fecha de vencimiento'),
  lista('envase', 'Estado del envase', 'Bueno', 'Golpeado', 'Abierto'),
  sino('certificado', 'Certificado de calidad'),
  numero('temperatura', 'Temperatura al llegar', '°C'),
  lista('nivel', 'Nivel educativo', 'Inicial', 'Primaria', 'Secundaria'),
  lista('muestra', 'Resultado del laboratorio', 'Sin muestra', 'En análisis', 'Apto', 'No apto'),
  numero('estudiantes', 'Estudiantes atendidos'),
  numero('dias-atencion', 'Días de atención', 'días'),
  // Pagos
  numero('precio-racion', 'Precio por ración', 'soles'),
  numero('plazo-entrega', 'Plazo de entrega', 'días'),
  fecha('programada', 'Fecha programada'),
  fecha('firma', 'Fecha de firma del contrato'),
  sino('justificado', 'Retraso justificado'),
  numero('deducciones', 'Deducciones', 'soles'),
  // Supervisión
  lista('tipo-alerta', 'Tipo de alerta', 'Salud', 'Calidad del alimento', 'Entrega', 'Infraestructura'),
  numero('afectados', 'Estudiantes afectados'),
  numero('alertas-abiertas', 'Alertas sin atender'),
  numero('dias-sin-visita', 'Días sin visita', 'días'),
];
