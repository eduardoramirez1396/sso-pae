import { DIA } from '@core/tiempo/fechas.util';
import { ClienteOidc } from '../models/cliente-oidc.model';
import { CuentaServicio } from '../models/cuenta-servicio.model';

export function motorReglas(ahora: number): ClienteOidc {
  return {
    clientId: 'motor-reglas',
    nombre: 'Motor de reglas',
    descripcion: 'Reglas de cada proceso: qué se pide y qué valor toma cada caso.',
    tipo: 'spa',
    uris: ['http://localhost:4321/ingreso'],
    urisSalida: ['http://localhost:4321/salida'],
    estado: 'activo',
    color: 'rosa',
    icono: 'engranaje',
    inicio: 'http://localhost:4321/ingreso',
    ejecutable: true,
    creado: ahora,
    responsable: 'Sede central · UTI',
  };
}

export function clientesSemilla(ahora: number): ClienteOidc[] {
  return [
    {
      clientId: 'sgi-web',
      nombre: 'SGI-PAE · Operación',
      descripcion: 'Gestión operativa: padrón, compras, contratos y entregas.',
      tipo: 'spa',
      uris: ['/app/sgi-web/callback'],
      urisSalida: ['/app/sgi-web'],
      estado: 'activo',
      color: 'violeta',
      inicio: '/app/sgi-web',
      ejecutable: true,
      creado: ahora - 200 * DIA,
      responsable: 'Sede central · Unidad de Operaciones',
    },
    {
      clientId: 'portal-proveedores',
      nombre: 'Portal de proveedores',
      descripcion: 'Contratos, certificados de calidad y expedientes de cobro.',
      tipo: 'spa',
      uris: ['/app/portal-proveedores/callback'],
      urisSalida: ['/app/portal-proveedores'],
      estado: 'activo',
      color: 'turquesa',
      inicio: '/app/portal-proveedores',
      ejecutable: true,
      creado: ahora - 150 * DIA,
      responsable: 'Sede central · Unidad de Compras',
    },
    {
      clientId: 'cgc-web',
      nombre: 'Comités de compra (CGC)',
      descripcion: 'Evaluación de ofertas, actas y conformidades del comité.',
      tipo: 'spa',
      uris: ['/app/cgc-web/callback'],
      urisSalida: ['/app/cgc-web'],
      estado: 'activo',
      color: 'ambar',
      inicio: '/app/cgc-web',
      ejecutable: true,
      creado: ahora - 120 * DIA,
      responsable: 'Sede central · Unidad de Compras',
    },
    {
      clientId: 'app-campo',
      nombre: 'App de campo',
      descripcion: 'Aplicación móvil para inspección en planta y entrega en la institución educativa.',
      tipo: 'movil',
      uris: ['pe.gob.sgipae.campo:/callback'],
      urisSalida: ['pe.gob.sgipae.campo:/salida'],
      estado: 'activo',
      color: 'cielo',
      inicio: '',
      ejecutable: false,
      creado: ahora - 90 * DIA,
      responsable: 'Sede central · Unidad de Supervisión',
    },
    motorReglas(ahora),
  ];
}

export const CONEXIONES_SEMILLA: Record<string, Pick<CuentaServicio, 'destino' | 'datos' | 'envia'>> = {
  'CS-01': { destino: 'SEACE', datos: ['Convocatorias', 'Contratos'] },
  'CS-02': { destino: 'SIAF', datos: ['Estado de los pagos'] },
  'CS-03': { destino: 'Plataforma de firma digital', datos: ['Documentos por firmar'], envia: true },
  'CS-04': { destino: 'Padrón de matrícula', datos: ['Matrícula escolar'] },
};

export function conexionReniec(ahora: number): Omit<CuentaServicio, 'huella'> {
  return {
    id: 'CS-05',
    nombre: 'Consulta de RENIEC',
    aplicativo: 'consola',
    uso: 'Trae los datos de la persona al registrarla con su DNI.',
    alcance: ['reniec.personas:leer'],
    rotarDias: 180,
    ultimaRotacion: ahora,
    versionSecreto: 1,
    estado: 'suspendida',
    creado: ahora,
    destino: 'RENIEC (por la PIDE)',
    datos: ['Nombres y apellidos', 'Fecha de nacimiento', 'Sexo'],
    url: 'https://pide.ejemplo.gob.pe/reniec/consulta',
    consulta: 'personas',
  };
}

export function cuentasSemilla(ahora: number): Omit<CuentaServicio, 'huella'>[] {
  return [
    {
      id: 'CS-01',
      nombre: 'Lectura del SEACE',
      aplicativo: 'sgi-web',
      uso: 'Lee convocatorias y contratos publicados.',
      alcance: ['seace.convocatorias:leer', 'seace.contratos:leer'],
      rotarDias: 90,
      ultimaRotacion: ahora - 120 * DIA,
      versionSecreto: 3,
      estado: 'activa',
      creado: ahora - 400 * DIA,
    },
    {
      id: 'CS-02',
      nombre: 'Pagos del SIAF',
      aplicativo: 'sgi-web',
      uso: 'Lee el estado de los pagos.',
      alcance: ['siaf.pagos:leer'],
      rotarDias: 90,
      ultimaRotacion: ahora - 30 * DIA,
      versionSecreto: 5,
      estado: 'activa',
      creado: ahora - 500 * DIA,
    },
    {
      id: 'CS-03',
      nombre: 'Firma digital',
      aplicativo: 'sgi-web',
      uso: 'Solicita la firma digital de documentos.',
      alcance: ['firma:solicitar'],
      rotarDias: 180,
      ultimaRotacion: ahora - 60 * DIA,
      versionSecreto: 2,
      estado: 'activa',
      creado: ahora - 300 * DIA,
    },
    {
      id: 'CS-04',
      nombre: 'Matrícula escolar',
      aplicativo: 'sgi-web',
      uso: 'Lee la matrícula para estimar raciones.',
      alcance: ['matricula:leer'],
      rotarDias: 90,
      ultimaRotacion: ahora - 10 * DIA,
      versionSecreto: 1,
      estado: 'activa',
      creado: ahora - 10 * DIA,
    },
  ];
}
