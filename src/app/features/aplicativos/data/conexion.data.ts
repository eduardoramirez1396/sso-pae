import { EstadoConexion } from '../models/conexion.model';

export const PLAZOS_CLAVE = [30, 60, 90, 180];

export const APP_CONSOLA = { clientId: 'consola', nombre: 'Consola de seguridad' };

export const RUTA_CONEXIONES = '/admin/aplicativos?ver=cuentas';

export const DESTINOS_CONEXION = [
  'SEACE',
  'SIAF',
  'Plataforma de firma digital',
  'Padrón de matrícula',
  'RENIEC (por la PIDE)',
  'SUNAT',
  'Mesa de partes digital',
];

export const DATOS_CONEXION = [
  'Convocatorias',
  'Contratos',
  'Estado de los pagos',
  'Documentos por firmar',
  'Matrícula escolar',
  'Nombres y apellidos',
  'Datos de empresas',
];

export const CLASE_CONEXION: Record<EstadoConexion['id'], string> = {
  ok: 'i-ok',
  falla: 'i-peligro',
  por_vencer: 'i-aviso',
  sin_probar: 'i-info',
  desactivada: 'i-neutra',
};
