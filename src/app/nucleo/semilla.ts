// Datos de demostración. Personas, empresas, RUC y documentos de identidad son ficticios (RUC enmascarados).
import { DIA, MIN } from './reloj';
import { completarDemo } from './persona';
import {
  TipoUnidadDef,
  Asignacion,
  ClienteOidc,
  CuentaServicio,
  Delegacion,
  Evento,
  Identidad,
  MetodoFactor,
  ModuloApp,
  PerfilCatalogo,
  Politica,
  Sesion,
  SolicitudAcceso,
  TipoUsuario,
  TipoUsuarioId,
  Unidad,
} from './modelo';

export const CLAVE_DEMO = 'Clave.Demo.2026';
export const EMISOR = 'https://idp.sgi-pae.example';
export const AUDIENCIA_API = 'seg-api';

const TIPOS_USUARIO: TipoUsuario[] = [
  { id: 'personal_pae', nombre: 'Personal del PAE', externo: false },
  { id: 'miembro_cgc', nombre: 'Miembro de CGC', externo: true },
  { id: 'proveedor', nombre: 'Proveedor', externo: true },
  { id: 'personal_campo', nombre: 'Personal en campo', externo: false },
];
/** De dónde salen los tipos creados o cambiados desde la consola (lo conecta Idp; leerlo dentro de un computed lo vuelve reactivo). */
let tiposGuardados: () => TipoUsuario[] = () => [];
export function conectarTiposUsuario(fuente: () => TipoUsuario[]): void {
  tiposGuardados = fuente;
}
export const todosTiposUsuario = (): TipoUsuario[] => {
  const g = tiposGuardados();
  return [...TIPOS_USUARIO.map((t) => g.find((x) => x.id === t.id) ?? t), ...g.filter((x) => !TIPOS_USUARIO.some((t) => t.id === x.id))];
};
export const tipoUsuarioDef = (id: TipoUsuarioId): TipoUsuario | undefined => todosTiposUsuario().find((t) => t.id === id);
export const nombreTipo = (id: TipoUsuarioId): string => tipoUsuarioDef(id)?.nombre ?? id;
export const esExterno = (id: TipoUsuarioId): boolean => tipoUsuarioDef(id)?.externo ?? true;

export const UNIDADES = [
  'Sede central · Oficina de seguridad',
  'Sede central · UTI',
  'UT Amazonas',
  'UT Cusco',
  'CGC Amazonas 1',
  'CGC Amazonas 2',
  'Empresa A · RUC 20•••••4512',
  'Empresa B · RUC 20•••••7731',
];

/** Catálogo inicial de unidades. Lo mantiene el Oficial o el Administrador en Unidades. */
export function unidadesSemilla(ahora: number): Unidad[] {
  const u = (id: string, nombre: string, tipo: Unidad['tipo'], codigo: string, padre?: string, region?: string, dias = 600): Unidad => ({ id, nombre, tipo, codigo, padre, region, estado: 'activa', creada: ahora - dias * DIA, creadaPor: 'Instalación del sistema' });
  return conProvincias(conAbreviaturas([
    u('UN-01', 'Sede central', 'sede', 'SC', undefined, 'Lima'),
    u('UN-02', 'Sede central · Oficina de seguridad', 'oficina', 'SC-OSI', 'Sede central', 'Lima'),
    u('UN-03', 'Sede central · UTI', 'oficina', 'SC-UTI', 'Sede central', 'Lima'),
    u('UN-04', 'UT Amazonas', 'ut', 'UT-01', undefined, 'Amazonas', 540),
    u('UN-05', 'UT Apurímac', 'ut', 'UT-03', undefined, 'Apurímac', 540),
    u('UN-06', 'UT Cusco', 'ut', 'UT-08', undefined, 'Cusco', 540),
    u('UN-07', 'UT Piura', 'ut', 'UT-20', undefined, 'Piura', 120),
    u('UN-08', 'CGC Amazonas 1', 'cgc', 'CGC-01-1', 'UT Amazonas', 'Amazonas', 400),
    u('UN-09', 'CGC Amazonas 2', 'cgc', 'CGC-01-2', 'UT Amazonas', 'Amazonas', 400),
    u('UN-10', 'Empresa A · RUC 20•••••4512', 'empresa', 'PRV-4512', undefined, 'Amazonas', 300),
    u('UN-11', 'Empresa B · RUC 20•••••7731', 'empresa', 'PRV-7731', undefined, 'Cusco', 300),
  ]));
}

export const TIPOS_UNIDAD: TipoUnidadDef[] = [
  { id: 'sede', nombre: 'Sede central', plural: 'Sede central', descripcion: 'La unidad principal del programa.', padre: [], icono: 'edificio', codigo: 'SC', externos: false },
  { id: 'oficina', nombre: 'Oficina de la sede', plural: 'Oficinas de la sede', descripcion: 'Un área dentro de la sede central (UTI, seguridad, logística…).', padre: ['sede'], icono: 'rejilla', codigo: 'SC', externos: false },
  { id: 'ut', nombre: 'Unidad territorial', plural: 'Unidades territoriales', descripcion: 'Atiende una región. Supervisa plantas y colegios.', padre: [], icono: 'ubicacion', codigo: 'UT', externos: false },
  { id: 'cgc', nombre: 'Comité de compra', plural: 'Comités de compra', descripcion: 'Compra los alimentos para los colegios.', padre: ['ut'], icono: 'usuarios', codigo: 'CGC', externos: true },
  { id: 'empresa', nombre: 'Empresa proveedora', plural: 'Empresas proveedoras', descripcion: 'Proveedor con contrato. Sus usuarios son externos.', padre: [], icono: 'capas', codigo: 'PRV', externos: true },
];
/** De dónde salen los tipos agregados desde la consola (lo conecta SegApi; leerlo dentro de un computed lo vuelve reactivo). */
let tiposPropios: () => TipoUnidadDef[] = () => [];
export function conectarTiposUnidad(fuente: () => TipoUnidadDef[]): void {
  tiposPropios = fuente;
}
export const todosTiposUnidad = (): TipoUnidadDef[] => [...TIPOS_UNIDAD, ...tiposPropios()];
export const tipoUnidadDef = (t: Unidad['tipo']): TipoUnidadDef | undefined => todosTiposUnidad().find((x) => x.id === t);
export const nombreTipoUnidad = (t: Unidad['tipo']): string => tipoUnidadDef(t)?.nombre ?? t;

const SIN_SIGLA = ['DE', 'DEL', 'LA', 'LAS', 'LOS', 'Y', 'E', 'EL', 'PARA'];
/**
 * Abreviatura libre a partir del nombre: UT CHICLAYO1 da UT-CHI1, CGC AMAZONAS 1 da CGC-AMA1,
 * EMPRESA C · RUC… da EMP-C y SEDE CENTRAL · LOGÍSTICA da LOG. Si ya existe, agrega 2, 3…
 */
export function siglaUnidad(tipo: Unidad['tipo'], nombre: string, usadas: Set<string>): string {
  const limpio = nombre
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/·\s*RUC.*$/, '')
    .replace(/^(SEDE CENTRAL\s*·|UT|CGC|EMPRESA)\s+/, '');
  const palabras = limpio.split(/[^A-Z0-9]+/).filter((w) => w && !SIN_SIGLA.includes(w));
  const letras = palabras.filter((w) => /[A-Z]/.test(w)).map((w) => w.replace(/\d+/g, ''));
  const numeros = palabras.flatMap((w) => w.match(/\d+/g) ?? []).join('').slice(0, 3);
  const sigla = (letras.length > 1 ? letras.map((w) => w[0]).join('').slice(0, 4) : (letras[0] ?? '').slice(0, 3)) + numeros;
  if (!sigla) return '';
  const pre = tipo === 'ut' ? 'UT' : tipo === 'cgc' ? 'CGC' : tipo === 'empresa' ? 'EMP' : tipo.startsWith('t-') ? (tipoUnidadDef(tipo)?.codigo ?? '') : '';
  const base = pre ? `${pre}-${sigla}` : sigla;
  let r = base;
  for (let n = 2; usadas.has(r); n++) r = `${base}${n}`;
  return r;
}
/** Abreviaturas de la instalación (la de seguridad se conoce como OSI). */
const ABREVIATURA_SEMILLA: Record<string, string> = { 'UN-02': 'OSI' };
/** Provincia de las unidades de ejemplo (las demás se quedan solo con el departamento). */
const PROVINCIA_SEMILLA: Record<string, string> = { 'UN-01': 'Lima', 'UN-02': 'Lima', 'UN-03': 'Lima', 'UN-04': 'Chachapoyas', 'UN-05': 'Abancay', 'UN-06': 'Cusco', 'UN-07': 'Piura', 'UN-08': 'Chachapoyas', 'UN-09': 'Utcubamba' };
export function conProvincias(l: Unidad[]): Unidad[] {
  for (const u of l) if (!u.provincia && u.region && PROVINCIA_SEMILLA[u.id]) u.provincia = PROVINCIA_SEMILLA[u.id];
  return l;
}
export function conAbreviaturas(l: Unidad[]): Unidad[] {
  const usadas = new Set(l.map((u) => u.abreviatura).filter((x): x is string => !!x));
  for (const u of l) {
    if (u.abreviatura) continue;
    u.abreviatura = ABREVIATURA_SEMILLA[u.id] ?? siglaUnidad(u.tipo, u.nombre, usadas);
    usadas.add(u.abreviatura);
  }
  return l;
}

/** Ámbito por defecto de un acceso según la unidad de la persona (las oficinas de la sede comparten Sede central). */
export function ambitoDe(unidad: string): string {
  return unidad.startsWith('Sede central') ? 'Sede central' : unidad;
}

/** Perfiles que se pueden elegir en la pantalla de ingreso con un solo clic. */
export interface PerfilRapido {
  usuario: string;
  rol: string;
  resumen: string;
}
export const PERFILES_RAPIDOS: PerfilRapido[] = [
  { usuario: 'lucia.ferrer', rol: 'Oficial de seguridad', resumen: 'Ve toda la consola. Publica políticas y desbloquea cuentas.' },
  { usuario: 'martin.rojas', rol: 'Administrador de accesos', resumen: 'Gestiona usuarios, aplicativos y conexiones entre sistemas.' },
  { usuario: 'carmen.aliaga', rol: 'Responsable de accesos · UT Amazonas', resumen: 'Crea y gestiona usuarios solo de su unidad.' },
  { usuario: 'jorge.paredes', rol: 'Miembro de CGC', resumen: 'Su política deja el doble factor como opcional.' },
  { usuario: 'elena.campos', rol: 'Proveedora · Empresa A', resumen: 'Externa. Código al correo en cada ingreso.' },
  { usuario: 'raul.mendoza', rol: 'Personal en campo', resumen: 'Sesión de 12 h. Usa aplicación autenticadora.' },
];

interface DefPersona {
  sub: string;
  codigo: string;
  usuario: string;
  nombre: string;
  correo: string;
  correoPersonal?: string;
  tipo: TipoUsuarioId;
  unidad: string;
  cargo: string;
  factor: MetodoFactor | null;
  exigeAutenticador?: boolean;
  estado?: Identidad['estado'];
  bloqueada?: boolean;
  diasSinIngreso?: number;
  directorio?: boolean;
}

const PERSONAS: DefPersona[] = [
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0001', codigo: 'u01', usuario: 'lucia.ferrer', nombre: 'Lucía Ferrer Salas', correo: 'lucia.ferrer@pae.example', tipo: 'personal_pae', unidad: 'Sede central · Oficina de seguridad', cargo: 'Oficial de seguridad de la información', factor: 'app', exigeAutenticador: true, directorio: true, diasSinIngreso: 1 },
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0002', codigo: 'u02', usuario: 'martin.rojas', nombre: 'Martín Rojas Vela', correo: 'martin.rojas@pae.example', tipo: 'personal_pae', unidad: 'Sede central · UTI', cargo: 'Administrador de accesos', factor: 'app', exigeAutenticador: true, directorio: true, diasSinIngreso: 0 },
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0015', codigo: 'u15', usuario: 'carmen.aliaga', nombre: 'Carmen Aliaga Torres', correo: 'carmen.aliaga@pae.example', correoPersonal: 'carmen.aliaga.t@correo.example', tipo: 'personal_pae', unidad: 'UT Amazonas', cargo: 'Jefa de la unidad territorial', factor: 'correo', directorio: true, diasSinIngreso: 0 },
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0020', codigo: 'u20', usuario: 'jorge.paredes', nombre: 'Jorge Paredes Lino', correo: 'jorge.paredes@cgc.example', tipo: 'miembro_cgc', unidad: 'CGC Amazonas 1', cargo: 'Miembro del comité de compra', factor: null, diasSinIngreso: 3 },
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0012', codigo: 'u12', usuario: 'elena.campos', nombre: 'Elena Campos Ríos', correo: 'elena.campos@empresa-a.example', tipo: 'proveedor', unidad: 'Empresa A · RUC 20•••••4512', cargo: 'Representante de la empresa', factor: 'correo', diasSinIngreso: 0 },
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0022', codigo: 'u22', usuario: 'raul.mendoza', nombre: 'Raúl Mendoza Cáceres', correo: 'raul.mendoza@pae.example', correoPersonal: 'raulmendozac@correo.example', tipo: 'personal_campo', unidad: 'UT Cusco', cargo: 'Supervisor de plantas', factor: 'app', diasSinIngreso: 0 },
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0018', codigo: 'u18', usuario: 'pedro.salinas', nombre: 'Pedro Salinas Vega', correo: 'pedro.salinas@pae.example', tipo: 'personal_pae', unidad: 'UT Amazonas', cargo: 'Gestor de compras', factor: 'correo', directorio: true, diasSinIngreso: 95 },
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0030', codigo: 'u30', usuario: 'sofia.nunez', nombre: 'Sofía Núñez Arce', correo: 'sofia.nunez@pae.example', tipo: 'personal_pae', unidad: 'UT Cusco', cargo: 'Coordinadora técnica territorial', factor: 'correo', bloqueada: true, directorio: true, diasSinIngreso: 2 },
  { sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0031', codigo: 'u31', usuario: 'ivan.prado', nombre: 'Iván Prado Ruiz', correo: 'ivan.prado@pae.example', tipo: 'personal_pae', unidad: 'UT Amazonas', cargo: 'Asistente administrativo', factor: 'correo', estado: 'suspendida', directorio: true, diasSinIngreso: 40 },
];

// Personas generadas para que las cifras de impacto tengan sentido.
const NOMBRES = ['Ana', 'Luis', 'Rosa', 'Hugo', 'Inés', 'Pablo', 'Nora', 'Tomás', 'Gina', 'Óscar', 'Vilma', 'Ciro', 'Delia', 'Mario'];
const APELLIDOS = ['Ccori Vargas', 'Ríos Castro', 'Poma Rivas', 'Salas Flores', 'Llanos Ramos', 'Ugarte Chávez', 'Paucar Medina', 'Vera Torres', 'Yupa Salas', 'Ortega Luna', 'Cano Villar', 'Benites Paz', 'Arana Soto', 'Mejía Lara'];
const GENERADOS: { tipo: TipoUsuarioId; unidad: string; cargo: string; factor: MetodoFactor | null; dominio: string; n: number }[] = [
  { tipo: 'miembro_cgc', unidad: 'CGC Amazonas 1', cargo: 'Miembro del comité de compra', factor: null, dominio: 'cgc.example', n: 4 },
  { tipo: 'miembro_cgc', unidad: 'CGC Amazonas 2', cargo: 'Miembro del comité de compra', factor: 'correo', dominio: 'cgc.example', n: 3 },
  { tipo: 'personal_pae', unidad: 'UT Amazonas', cargo: 'Asistente técnico', factor: 'correo', dominio: 'pae.example', n: 3 },
  { tipo: 'proveedor', unidad: 'Empresa B · RUC 20•••••7731', cargo: 'Responsable de calidad', factor: 'correo', dominio: 'empresa-b.example', n: 2 },
  { tipo: 'personal_campo', unidad: 'UT Amazonas', cargo: 'Supervisor de plantas', factor: 'app', dominio: 'pae.example', n: 2 },
];

export const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Primera letra en mayúscula y espacios de más fuera. */
export function textoCatalogo(t: string): string {
  const v = (t ?? '').trim().replace(/\s+/g, ' ');
  return v ? v.charAt(0).toLocaleUpperCase('es') + v.slice(1) : '';
}

export function personasSemilla(ahora: number): Identidad[] {
  const base = (d: DefPersona): Identidad => ({
    sub: d.sub,
    codigo: d.codigo,
    usuario: d.usuario,
    nombre: d.nombre,
    correo: d.correo,
    correoPersonal: d.correoPersonal,
    tipo: d.tipo,
    unidad: d.unidad,
    cargo: d.cargo,
    estado: d.estado ?? 'activa',
    bloqueada: d.bloqueada ?? false,
    bloqueadaEn: d.bloqueada ? ahora - 2 * DIA : undefined,
    fallidos: d.bloqueada ? 5 : 0,
    factor: d.factor,
    exigeAutenticador: d.exigeAutenticador ?? false,
    idDirectorio: d.directorio ? `ad-${d.sub.slice(-8)}` : undefined,
    ultimoIngreso: d.diasSinIngreso === undefined ? undefined : ahora - d.diasSinIngreso * DIA - 3 * 60 * MIN,
    claveCambiada: ahora - 40 * DIA,
    creado: ahora - 300 * DIA,
    creadoPor: 'Carga inicial',
  });
  const lista = PERSONAS.map(base);
  let i = 0;
  let correlativo = 40;
  for (const g of GENERADOS) {
    for (let k = 0; k < g.n; k++) {
      const nombre = `${NOMBRES[i % NOMBRES.length]} ${APELLIDOS[(i * 5 + 3) % APELLIDOS.length]}`;
      const [n1, a1] = [nombre.split(' ')[0], nombre.split(' ')[1]];
      const usuario = sinTildes(`${n1}.${a1}`);
      const sub = `0b5e6f3a-7c1d-4f2a-9e10-01a1c0de${String(correlativo).padStart(4, '0')}`;
      lista.push(
        base({
          sub,
          codigo: `u${correlativo}`,
          usuario,
          nombre,
          correo: `${usuario}@${g.dominio}`,
          tipo: g.tipo,
          unidad: g.unidad,
          cargo: g.cargo,
          factor: g.factor,
          diasSinIngreso: (i * 7) % 20,
          directorio: g.tipo === 'personal_pae',
        }),
      );
      i++;
      correlativo++;
    }
  }
  return lista.map(completarDemo);
}

export function politicasSemilla(ahora: number): Politica[] {
  const autor = 'Lucía Ferrer Salas';
  const comun = { metodoIngreso: 'cuenta_pae' as const, primeraClave: 'enlace' as 'enlace' | 'documento', sesionUnica: true, ventanaUnica: true, autor };
  const pae = { ...comun, tipo: 'personal_pae' as const, dobleFactor: 'obligatorio' as const, metodos: ['app', 'correo'] as MetodoFactor[], sesionMin: 480, inactividadMin: 30, intentos: 5, diasSinIngreso: 90 };
  const cgc = { ...comun, tipo: 'miembro_cgc' as const, dobleFactor: 'opcional' as const, metodos: ['correo'] as MetodoFactor[], sesionMin: 240, inactividadMin: 15, intentos: 5, diasSinIngreso: 60 };
  const prov = { ...comun, primeraClave: 'documento' as const, tipo: 'proveedor' as const, dobleFactor: 'obligatorio' as const, metodos: ['correo', 'app'] as MetodoFactor[], sesionMin: 240, inactividadMin: 15, intentos: 5, diasSinIngreso: 180 };
  const campo = { ...comun, tipo: 'personal_campo' as const, dobleFactor: 'obligatorio' as const, metodos: ['app'] as MetodoFactor[], sesionMin: 720, inactividadMin: 60, intentos: 5, diasSinIngreso: 90 };
  return [
    // Personal del PAE: tres versiones para mostrar el historial
    { ...pae, version: 1, publicada: ahora - 150 * DIA, sustento: 'Versión inicial acordada con la UTI.', inactividadMin: 45, sesionUnica: false, intentos: 6 },
    { ...pae, version: 2, publicada: ahora - 75 * DIA, sustento: 'Recomendación de auditoría interna: menos tiempo sin actividad y menos intentos.', sesionUnica: false },
    { ...pae, version: 3, publicada: ahora - 12 * DIA, sustento: 'Acuerdo del comité de seguridad: una sola sesión por persona.' },
    { ...cgc, version: 1, publicada: ahora - 150 * DIA, sustento: 'Versión inicial acordada con la UTI.' },
    { ...prov, version: 1, publicada: ahora - 150 * DIA, sustento: 'Versión inicial acordada con la UTI.', dobleFactor: 'opcional', metodos: ['correo'] },
    { ...prov, version: 2, publicada: ahora - 40 * DIA, sustento: 'Los proveedores ven contratos y cobros: se exige doble factor.' },
    { ...campo, version: 1, publicada: ahora - 150 * DIA, sustento: 'Versión inicial acordada con la UTI.', sesionMin: 480 },
    { ...campo, version: 2, publicada: ahora - 30 * DIA, sustento: 'Las jornadas en campo duran hasta 12 horas.' },
  ];
}

export function clientesSemilla(ahora: number): ClienteOidc[] {
  return [
    { clientId: 'sgi-web', nombre: 'SGI-PAE · Operación', descripcion: 'Gestión operativa: padrón, compras, contratos y entregas.', tipo: 'spa', uris: ['/app/sgi-web/callback'], urisSalida: ['/app/sgi-web'], estado: 'activo', color: 'violeta', inicio: '/app/sgi-web', ejecutable: true, creado: ahora - 200 * DIA, responsable: 'Sede central · Unidad de Operaciones' },
    { clientId: 'portal-proveedores', nombre: 'Portal de proveedores', descripcion: 'Contratos, certificados de calidad y expedientes de cobro.', tipo: 'spa', uris: ['/app/portal-proveedores/callback'], urisSalida: ['/app/portal-proveedores'], estado: 'activo', color: 'turquesa', inicio: '/app/portal-proveedores', ejecutable: true, creado: ahora - 150 * DIA, responsable: 'Sede central · Unidad de Compras' },
    { clientId: 'cgc-web', nombre: 'Comités de compra (CGC)', descripcion: 'Evaluación de ofertas, actas y conformidades del comité.', tipo: 'spa', uris: ['/app/cgc-web/callback'], urisSalida: ['/app/cgc-web'], estado: 'activo', color: 'ambar', inicio: '/app/cgc-web', ejecutable: true, creado: ahora - 120 * DIA, responsable: 'Sede central · Unidad de Compras' },
    { clientId: 'app-campo', nombre: 'App de campo', descripcion: 'Aplicación móvil para inspección en planta y entrega en la institución educativa.', tipo: 'movil', uris: ['pe.gob.sgipae.campo:/callback'], urisSalida: ['pe.gob.sgipae.campo:/salida'], estado: 'activo', color: 'cielo', inicio: '', ejecutable: false, creado: ahora - 90 * DIA, responsable: 'Sede central · Unidad de Supervisión' },
  ];
}

/** Lo que se sabe de cada conexión de prueba: a qué sistema va y qué datos usa. */
export const CONEXIONES_SEMILLA: Record<string, Pick<CuentaServicio, 'destino' | 'datos' | 'envia'>> = {
  'CS-01': { destino: 'SEACE', datos: ['Convocatorias', 'Contratos'] },
  'CS-02': { destino: 'SIAF', datos: ['Estado de los pagos'] },
  'CS-03': { destino: 'Plataforma de firma digital', datos: ['Documentos por firmar'], envia: true },
  'CS-04': { destino: 'Padrón de matrícula', datos: ['Matrícula escolar'] },
};

/** Consulta de datos por DNI. Empieza desactivada: todavía no hay convenio con la PIDE. */
export function conexionReniec(ahora: number): Omit<CuentaServicio, 'huella'> {
  return { id: 'CS-05', nombre: 'Consulta de RENIEC', aplicativo: 'consola', uso: 'Trae los datos de la persona al registrarla con su DNI.', alcance: ['reniec.personas:leer'], rotarDias: 180, ultimaRotacion: ahora, versionSecreto: 1, estado: 'suspendida', creado: ahora, destino: 'RENIEC (por la PIDE)', datos: ['Nombres y apellidos', 'Fecha de nacimiento', 'Sexo'], url: 'https://pide.ejemplo.gob.pe/reniec/consulta', consulta: 'personas' };
}

export function cuentasSemilla(ahora: number): Omit<CuentaServicio, 'huella'>[] {
  return [
    { id: 'CS-01', nombre: 'Lectura del SEACE', aplicativo: 'sgi-web', uso: 'Lee convocatorias y contratos publicados.', alcance: ['seace.convocatorias:leer', 'seace.contratos:leer'], rotarDias: 90, ultimaRotacion: ahora - 120 * DIA, versionSecreto: 3, estado: 'activa', creado: ahora - 400 * DIA },
    { id: 'CS-02', nombre: 'Pagos del SIAF', aplicativo: 'sgi-web', uso: 'Lee el estado de los pagos.', alcance: ['siaf.pagos:leer'], rotarDias: 90, ultimaRotacion: ahora - 30 * DIA, versionSecreto: 5, estado: 'activa', creado: ahora - 500 * DIA },
    { id: 'CS-03', nombre: 'Firma digital', aplicativo: 'sgi-web', uso: 'Solicita la firma digital de documentos.', alcance: ['firma:solicitar'], rotarDias: 180, ultimaRotacion: ahora - 60 * DIA, versionSecreto: 2, estado: 'activa', creado: ahora - 300 * DIA },
    { id: 'CS-04', nombre: 'Matrícula escolar', aplicativo: 'sgi-web', uso: 'Lee la matrícula para estimar raciones.', alcance: ['matricula:leer'], rotarDias: 90, ultimaRotacion: ahora - 10 * DIA, versionSecreto: 1, estado: 'activa', creado: ahora - 10 * DIA },
  ];
}

// ---------- Estructura de cada aplicativo: módulos › opciones › acciones ----------
export const ACCIONES_BASE: Record<string, string> = {
  CON: 'Consultar',
  REG: 'Registrar',
  MOD: 'Modificar',
  ELI: 'Eliminar',
  APR: 'Aprobar',
  EXP: 'Exportar',
  ANU: 'Anular',
  FIR: 'Firmar',
};

type DefEstructura = [string, string, [string, string, string][]][];
function estructura(def: DefEstructura): ModuloApp[] {
  return def.map(([codigo, nombre, ops]) => ({
    codigo,
    nombre,
    estado: 'activo',
    opciones: ops.map(([oc, on, acs]) => ({ codigo: oc, nombre: on, estado: 'activo', acciones: acs.split(' ').map((a) => ({ codigo: a, nombre: ACCIONES_BASE[a] ?? a, estado: 'activo' })) })),
  }));
}

export const ESTRUCTURAS_SEMILLA: Record<string, ModuloApp[]> = {
  'sgi-web': estructura([
    ['PAD', 'Padrón', [['IIEE', 'Instituciones educativas', 'CON REG MOD EXP'], ['USU', 'Usuarios del servicio', 'CON EXP']]],
    ['COM', 'Compras', [['PRO', 'Procesos de compra', 'CON REG MOD APR'], ['CTR', 'Contratos', 'CON REG MOD FIR']]],
    ['ENT', 'Entregas', [['PRG', 'Programación de entregas', 'CON REG MOD APR EXP'], ['ACT', 'Actas de entrega', 'CON REG ANU']]],
    ['REP', 'Reportes', [['TAB', 'Tablero operativo', 'CON EXP']]],
  ]),
  'portal-proveedores': estructura([
    ['CTR', 'Contratos', [['MIS', 'Mis contratos', 'CON EXP'], ['PER', 'Personal del proveedor', 'CON REG MOD ELI']]],
    ['CAL', 'Calidad', [['CER', 'Certificados de calidad', 'CON REG MOD']]],
    ['COB', 'Cobros', [['EXP', 'Expedientes de cobro', 'CON REG'], ['PAG', 'Estado de pagos', 'CON']]],
  ]),
  'cgc-web': estructura([
    ['EVA', 'Evaluación', [['OFE', 'Ofertas', 'CON MOD APR']]],
    ['ACT', 'Actas', [['SES', 'Actas de sesión', 'CON REG FIR']]],
    ['CNF', 'Conformidades', [['ENT', 'Conformidad de entrega', 'CON REG APR']]],
  ]),
  'app-campo': estructura([
    ['INS', 'Inspección en planta', [['FIC', 'Ficha de inspección', 'CON REG MOD']]],
    ['ENT', 'Entrega en la IE', [['REC', 'Recepción de alimentos', 'CON REG'], ['INC', 'Incidencias', 'CON REG']]],
  ]),
};

/** Todas las rutas MÓDULO/OPCIÓN/ACCIÓN de un aplicativo. */
export function rutasDe(mods: ModuloApp[]): string[] {
  return mods.flatMap((m) => m.opciones.flatMap((o) => o.acciones.map((a) => `${m.codigo}/${o.codigo}/${a.codigo}`)));
}
const R = (app: string, f: (r: string) => boolean = () => true) => rutasDe(ESTRUCTURAS_SEMILLA[app]).filter(f);
const fin = (...acs: string[]) => (r: string) => acs.some((a) => r.endsWith('/' + a));
const ini = (...pre: string[]) => (r: string) => pre.some((p) => r.startsWith(p));

export const PERFILES: PerfilCatalogo[] = [
  { id: 'p-jut', app: 'sgi-web', nombre: 'Jefatura de UT', descripcion: 'Aprueba, firma y anula en su unidad territorial.', tipos: ['personal_pae'], permisos: R('sgi-web', fin('CON', 'APR', 'EXP', 'FIR', 'ANU')) },
  { id: 'p-gc', app: 'sgi-web', nombre: 'Gestor de compras', descripcion: 'Registra y sigue los procesos de compra.', tipos: ['personal_pae'], permisos: [...R('sgi-web', ini('COM/')), ...R('sgi-web', (r) => ini('PAD/', 'ENT/PRG/')(r) && fin('CON')(r))].filter((r) => !r.endsWith('/APR') && !r.endsWith('/FIR')) },
  { id: 'p-ctt', app: 'sgi-web', nombre: 'Coordinación técnica', descripcion: 'Programa las entregas y registra sus actas. Las aprueba la jefatura.', tipos: ['personal_pae'], permisos: [...R('sgi-web', (r) => ini('ENT/', 'REP/')(r) && !fin('APR', 'ANU')(r)), ...R('sgi-web', (r) => ini('PAD/')(r) && fin('CON', 'MOD')(r))] },
  { id: 'p-sup', app: 'sgi-web', nombre: 'Supervisión de plantas', descripcion: 'Consulta el estado de las plantas y almacenes.', tipos: ['personal_pae', 'personal_campo'], permisos: R('sgi-web', (r) => ini('PAD/', 'ENT/', 'REP/')(r) && fin('CON')(r)) },
  { id: 'p-consulta', app: 'sgi-web', nombre: 'Consulta', descripcion: 'Solo lectura.', tipos: ['personal_pae'], permisos: R('sgi-web', fin('CON')) },
  { id: 'p-prov-rep', app: 'portal-proveedores', nombre: 'Representante del proveedor', descripcion: 'Firma contratos y gestiona a su personal.', tipos: ['proveedor'], permisos: R('portal-proveedores') },
  { id: 'p-prov-cal', app: 'portal-proveedores', nombre: 'Responsable de calidad', descripcion: 'Carga certificados y liberaciones.', tipos: ['proveedor'], permisos: [...R('portal-proveedores', ini('CAL/')), ...R('portal-proveedores', (r) => ini('CTR/MIS/')(r) && fin('CON')(r))] },
  { id: 'p-cgc-miembro', app: 'cgc-web', nombre: 'Miembro del comité', descripcion: 'Evalúa ofertas y firma actas.', tipos: ['miembro_cgc'], permisos: R('cgc-web', (r) => fin('CON', 'MOD', 'FIR')(r)) },
  { id: 'p-cgc-pres', app: 'cgc-web', nombre: 'Presidencia del comité', descripcion: 'Conduce las sesiones del comité.', tipos: ['miembro_cgc'], permisos: R('cgc-web') },
  { id: 'p-campo', app: 'app-campo', nombre: 'Inspección en campo', descripcion: 'Registra inspecciones y actas de entrega.', tipos: ['personal_campo'], permisos: R('app-campo') },
  { id: 'p-seg-oficial', app: 'consola', nombre: 'Oficial de seguridad', descripcion: 'Toda la consola de seguridad.', tipos: ['personal_pae'], privilegiado: true },
  { id: 'p-seg-admin', app: 'consola', nombre: 'Administración de accesos', descripcion: 'Usuarios, aplicativos y conexiones entre sistemas.', tipos: ['personal_pae'], privilegiado: true },
];

export function asignacionesSemilla(ahora: number, identidades: Identidad[]): Asignacion[] {
  const fijas: [string, string, string][] = [
    ['u01', 'p-seg-oficial', 'Sede central'],
    ['u01', 'p-seg-admin', 'Sede central'],
    ['u01', 'p-consulta', 'Sede central'],
    ['u01', 'p-ctt', 'Sede central'],
    ['u02', 'p-seg-admin', 'Sede central'],
    ['u15', 'p-jut', 'UT Amazonas'],
    ['u15', 'p-gc', 'UT Amazonas'],
    ['u20', 'p-cgc-miembro', 'CGC Amazonas 1'],
    ['u20', 'p-cgc-pres', 'CGC Amazonas 2'],
    ['u12', 'p-prov-rep', 'Empresa A · RUC 20•••••4512'],
    ['u12', 'p-prov-cal', 'Empresa A · RUC 20•••••4512'],
    ['u22', 'p-campo', 'UT Cusco'],
    ['u22', 'p-campo', 'UT Apurímac'],
    ['u22', 'p-sup', 'UT Cusco'],
    ['u18', 'p-gc', 'UT Amazonas'],
    ['u30', 'p-ctt', 'UT Cusco'],
    ['u31', 'p-gc', 'UT Amazonas'],
  ];
  const porCodigo = new Map(identidades.map((i) => [i.codigo, i]));
  const lista: Asignacion[] = [];
  let n = 1;
  for (const [cod, perfil, ambito] of fijas) {
    const id = porCodigo.get(cod);
    if (id) lista.push({ id: `A-${String(n++).padStart(3, '0')}`, sub: id.sub, perfil, ambito, desde: ahora - 100 * DIA, otorgadoPor: 'Carga inicial' });
  }
  for (const i of identidades.filter((x) => Number(x.codigo.slice(1)) >= 40)) {
    const perfil = i.tipo === 'miembro_cgc' ? 'p-cgc-miembro' : i.tipo === 'proveedor' ? 'p-prov-cal' : i.tipo === 'personal_campo' ? 'p-campo' : 'p-consulta';
    lista.push({ id: `A-${String(n++).padStart(3, '0')}`, sub: i.sub, perfil, ambito: i.unidad, desde: ahora - 50 * DIA, otorgadoPor: 'Carga inicial' });
  }
  return lista;
}

export function delegacionesSemilla(ahora: number): Delegacion[] {
  return [
    {
      id: 'DL-01',
      sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0015',
      unidad: 'UT Amazonas',
      tipos: ['personal_pae', 'personal_campo'],
      permisos: { crear: true, suspender: true, baja: false, cerrarSesiones: true, asignarAccesos: true },
      apps: ['sgi-web', 'app-campo'],
      hasta: ahora + 180 * DIA,
      otorgadoPor: 'Lucía Ferrer Salas',
      creado: ahora - 20 * DIA,
      estado: 'vigente',
    },
  ];
}

export function solicitudesSemilla(ahora: number): SolicitudAcceso[] {
  const u = (n: string) => `0b5e6f3a-7c1d-4f2a-9e10-01a1c0de00${n}`;
  const H = 60 * MIN;
  return [
    { id: 'SOL-0001', sub: u('22'), solicitante: u('22'), perfil: 'p-sup', ambito: 'UT Apurímac', justificacion: 'Cubrirá la supervisión de plantas en Apurímac durante diciembre (dato ficticio).', estado: 'pendiente', creada: ahora - 2 * DIA },
    { id: 'SOL-0002', sub: u('18'), solicitante: u('15'), perfil: 'p-sup', ambito: 'UT Amazonas', justificacion: 'Apoyará la supervisión de plantas en la provincia (dato ficticio).', estado: 'pendiente', creada: ahora - 5 * H },
    { id: 'SOL-0003', sub: u('50'), solicitante: u('50'), perfil: 'p-prov-rep', ambito: 'Empresa B · RUC 20•••••7731', justificacion: 'Asume la representación de la empresa ante el PAE (dato ficticio).', estado: 'pendiente', creada: ahora - DIA },
    { id: 'SOL-0004', sub: u('30'), solicitante: u('30'), perfil: 'p-sup', ambito: 'UT Cusco', justificacion: 'Necesita ver el estado de los almacenes de su ruta (dato ficticio).', estado: 'pendiente', creada: ahora - 3 * H },
    { id: 'SOL-0005', sub: u('18'), solicitante: u('18'), perfil: 'p-gc', ambito: 'UT Amazonas', justificacion: 'Registrará los procesos de compra de la UT (dato ficticio).', estado: 'aprobada', creada: ahora - 31 * DIA, decidida: ahora - 30 * DIA, decididaPor: 'Carmen Aliaga Torres (como responsable de accesos de UT Amazonas)', decididaPorSub: u('15'), comentario: 'Conforme con su cargo.' },
    { id: 'SOL-0006', sub: u('22'), solicitante: u('22'), perfil: 'p-ctt', ambito: 'UT Cusco', justificacion: 'Quiere revisar los reportes de entrega (dato ficticio).', estado: 'rechazada', creada: ahora - 13 * DIA, decidida: ahora - 12 * DIA, decididaPor: 'Martín Rojas Vela', decididaPorSub: u('02'), comentario: 'El perfil no corresponde a su función de inspección en campo.' },
  ];
}

export function sesionesSemilla(ahora: number, navegadorAjeno: string): Omit<Sesion, 'venceMax' | 'inactividadMin'>[] {
  const s = (sub: string, dispositivo: string, tipoDispositivo: Sesion['tipoDispositivo'], ip: string, haceMin: number, actividadMin: number, amr: string[], clientes: string[], sinSenal = false) => ({
    sid: crypto.randomUUID(),
    sub,
    inicio: ahora - haceMin * MIN,
    ultimaActividad: ahora - actividadMin * MIN,
    amr,
    dispositivo,
    tipoDispositivo,
    ip,
    navegador: navegadorAjeno,
    estado: 'activa' as const,
    clientes,
    sinSenal,
  });
  return [
    s('0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0015', 'Safari · iPhone', 'movil', '198.51.100.23', 50, 4, ['pwd', 'otp'], ['sgi-web']),
    s('0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0012', 'Edge · Windows', 'escritorio', '203.0.113.80', 120, 6, ['pwd', 'otp'], ['portal-proveedores']),
    s('0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0022', 'App de campo · Android', 'campo', '198.51.100.140', 180, 50, ['pwd', 'otp'], ['app-campo'], true),
    s('0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0002', 'Firefox · Ubuntu', 'escritorio', '198.51.100.7', 20, 2, ['pwd', 'otp'], []),
    s('0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0041', 'Chrome · Android', 'movil', '203.0.113.150', 35, 9, ['pwd'], ['cgc-web']),
  ];
}

function ingresosSemilla(ahora: number): Omit<Evento, 'id'>[] {
  const u = (n: string) => `0b5e6f3a-7c1d-4f2a-9e10-01a1c0de00${n}`;
  const gente: [string, string, string, string, string, string][] = [
    ['Lucía Ferrer Salas', u('01'), 'Sede central · Oficina de seguridad', '203.0.113.24', 'Chrome · macOS', 'Ingreso con contraseña y aplicación autenticadora.'],
    ['Martín Rojas Vela', u('02'), 'Sede central · UTI', '198.51.100.7', 'Firefox · Ubuntu', 'Ingreso con contraseña y aplicación autenticadora.'],
    ['Carmen Aliaga Torres', u('15'), 'UT Amazonas', '198.51.100.23', 'Safari · iPhone', 'Ingreso con contraseña y código al correo.'],
    ['Pedro Salinas Vega', u('18'), 'UT Amazonas', '198.51.100.31', 'Chrome · Windows', 'Ingreso con contraseña y código al correo.'],
    ['Raúl Mendoza Cáceres', u('22'), 'UT Cusco', '198.51.100.140', 'App de campo · Android', 'Ingreso con contraseña y aplicación autenticadora.'],
    ['Elena Campos Ríos', u('12'), 'Empresa A · RUC 20•••••4512', '203.0.113.80', 'Edge · Windows', 'Ingreso con contraseña y código al correo.'],
    ['Jorge Paredes Lino', u('20'), 'CGC Amazonas 1', '192.0.2.45', 'Chrome · Android', 'Ingreso con contraseña.'],
  ];
  const l: Omit<Evento, 'id'>[] = [];
  for (let d = 1; d <= 29; d++) {
    const n = 2 + ((d * 7) % 4);
    for (let k = 0; k < n; k++) {
      const [actor, sub, unidad, ip, dispositivo, detalle] = gente[(d * 3 + k * 5) % gente.length];
      l.push({ t: ahora - d * DIA - (8 + k * 2) * 60 * MIN, tipo: 'ingreso', actor, actorSub: sub, sujetoSub: sub, unidad, ip, dispositivo, detalle, resultado: 'ok' });
    }
  }
  return l;
}

export function eventosSemilla(ahora: number): Omit<Evento, 'id'>[] {
  const u = (n: string) => `0b5e6f3a-7c1d-4f2a-9e10-01a1c0de00${n}`;
  const e = (haceMin: number, x: Omit<Evento, 'id' | 't'>): Omit<Evento, 'id'> => ({ t: ahora - haceMin * MIN, ...x });
  return [
    e(60 * 24 * 150, { tipo: 'politica', actor: 'Lucía Ferrer Salas', actorSub: u('01'), detalle: 'Publicó la versión 1 de las cuatro políticas.', resultado: 'ok' }),
    e(60 * 24 * 75, { tipo: 'politica', actor: 'Lucía Ferrer Salas', actorSub: u('01'), detalle: 'Publicó la versión 2 de Personal del PAE: cierre por inactividad 45 → 30 min; intentos 6 → 5.', antes: 'v1', despues: 'v2', resultado: 'ok' }),
    e(60 * 24 * 40, { tipo: 'politica', actor: 'Lucía Ferrer Salas', actorSub: u('01'), detalle: 'Publicó la versión 2 de Proveedor: doble factor opcional → obligatorio; métodos: correo → correo y aplicación.', antes: 'v1', despues: 'v2', resultado: 'ok' }),
    e(60 * 24 * 30, { tipo: 'politica', actor: 'Lucía Ferrer Salas', actorSub: u('01'), detalle: 'Publicó la versión 2 de Personal en campo: duración de la sesión 480 → 720 min.', antes: 'v1', despues: 'v2', resultado: 'ok' }),
    e(60 * 24 * 12, { tipo: 'politica', actor: 'Lucía Ferrer Salas', actorSub: u('01'), detalle: 'Publicó la versión 3 de Personal del PAE: una sola sesión a la vez No → Sí.', antes: 'v2', despues: 'v3', resultado: 'ok' }),
    // Solicitudes de acceso (coinciden con las de la semilla)
    e(60 * 24 * 31, { tipo: 'solicitud_acceso', actor: 'Pedro Salinas Vega', actorSub: u('18'), sujeto: 'Pedro Salinas Vega', sujetoSub: u('18'), unidad: 'UT Amazonas', aplicativo: 'sgi-web', detalle: 'Pidió el perfil Gestor de compras en SGI-PAE · Operación, ámbito UT Amazonas.', antes: '—', despues: 'pendiente', resultado: 'ok' }),
    e(60 * 24 * 30, { tipo: 'solicitud_acceso', actor: 'Carmen Aliaga Torres (como responsable de accesos de UT Amazonas)', actorSub: u('15'), sujeto: 'Pedro Salinas Vega', sujetoSub: u('18'), unidad: 'UT Amazonas', aplicativo: 'sgi-web', detalle: 'Aprobó la solicitud SOL-0005: perfil Gestor de compras en UT Amazonas. Comentario: Conforme con su cargo.', antes: 'pendiente', despues: 'aprobada', resultado: 'ok' }),
    e(60 * 24 * 30 - 1, { tipo: 'acceso_perfil', actor: 'Carmen Aliaga Torres (como responsable de accesos de UT Amazonas)', actorSub: u('15'), sujeto: 'Pedro Salinas Vega', sujetoSub: u('18'), unidad: 'UT Amazonas', aplicativo: 'sgi-web', detalle: 'Le dio el perfil Gestor de compras en UT Amazonas.', antes: '—', despues: 'Gestor de compras', resultado: 'ok' }),
    e(60 * 24 * 18, { tipo: 'acceso_perfil', actor: 'Martín Rojas Vela', actorSub: u('02'), sujeto: 'Raúl Mendoza Cáceres', sujetoSub: u('22'), unidad: 'UT Cusco', aplicativo: 'sgi-web', detalle: 'Le dio el perfil Supervisión de plantas en UT Cusco.', antes: '—', despues: 'Supervisión de plantas', resultado: 'ok' }),
    e(60 * 24 * 13, { tipo: 'solicitud_acceso', actor: 'Raúl Mendoza Cáceres', actorSub: u('22'), sujeto: 'Raúl Mendoza Cáceres', sujetoSub: u('22'), unidad: 'UT Cusco', aplicativo: 'sgi-web', detalle: 'Pidió el perfil Coordinación técnica en SGI-PAE · Operación, ámbito UT Cusco.', antes: '—', despues: 'pendiente', resultado: 'ok' }),
    e(60 * 24 * 12, { tipo: 'solicitud_acceso', actor: 'Martín Rojas Vela', actorSub: u('02'), sujeto: 'Raúl Mendoza Cáceres', sujetoSub: u('22'), unidad: 'UT Cusco', aplicativo: 'sgi-web', detalle: 'Rechazó la solicitud SOL-0006: perfil Coordinación técnica en UT Cusco. Motivo: El perfil no corresponde a su función de inspección en campo.', antes: 'pendiente', despues: 'rechazada', resultado: 'ok' }),
    e(60 * 24 * 2, { tipo: 'solicitud_acceso', actor: 'Raúl Mendoza Cáceres', actorSub: u('22'), sujeto: 'Raúl Mendoza Cáceres', sujetoSub: u('22'), unidad: 'UT Cusco', aplicativo: 'sgi-web', detalle: 'Pidió el perfil Supervisión de plantas en SGI-PAE · Operación, ámbito UT Apurímac.', antes: '—', despues: 'pendiente', resultado: 'ok' }),
    e(60 * 24, { tipo: 'solicitud_acceso', actor: 'Elena Campos Ríos', actorSub: u('12'), sujeto: 'Elena Campos Ríos', sujetoSub: u('12'), unidad: 'Empresa A · RUC 20•••••4512', aplicativo: 'portal-proveedores', detalle: 'Pidió el perfil Representante del proveedor en Portal de proveedores, ámbito Empresa A · RUC 20•••••4512.', antes: '—', despues: 'pendiente', resultado: 'ok' }),
    e(300, { tipo: 'solicitud_acceso', actor: 'Carmen Aliaga Torres', actorSub: u('15'), sujeto: 'Pedro Salinas Vega', sujetoSub: u('18'), unidad: 'UT Amazonas', aplicativo: 'sgi-web', detalle: 'Pidió para Pedro Salinas Vega el perfil Supervisión de plantas en SGI-PAE · Operación, ámbito UT Amazonas.', antes: '—', despues: 'pendiente', resultado: 'ok' }),
    e(180 + 5, { tipo: 'solicitud_acceso', actor: 'Sofía Núñez Arce', actorSub: u('30'), sujeto: 'Sofía Núñez Arce', sujetoSub: u('30'), unidad: 'UT Cusco', aplicativo: 'sgi-web', detalle: 'Pidió el perfil Supervisión de plantas en SGI-PAE · Operación, ámbito UT Cusco.', antes: '—', despues: 'pendiente', resultado: 'ok' }),
    // Intentos fallidos sueltos y accesos negados
    ...[2, 1].map((k) => e(60 * 24 * 8 + k, { tipo: 'intento_fallido', actor: '(sin sesión)', sujeto: 'Pedro Salinas Vega', sujetoSub: u('18'), unidad: 'UT Amazonas', ip: '198.51.100.31', detalle: `Contraseña incorrecta (intento ${3 - k} de 5).`, resultado: 'fallido' })),
    e(60 * 24 * 15, { tipo: 'intento_fallido', actor: '(sin sesión)', sujeto: 'Elena Campos Ríos', sujetoSub: u('12'), unidad: 'Empresa A · RUC 20•••••4512', ip: '203.0.113.80', detalle: 'Código de verificación incorrecto.', resultado: 'fallido' }),
    ...[3, 2, 1].map((k) => e(60 * 24 * 22 + k, { tipo: 'intento_fallido', actor: '(sin sesión)', sujeto: 'Jorge Paredes Lino', sujetoSub: u('20'), unidad: 'CGC Amazonas 1', ip: '192.0.2.45', detalle: `Contraseña incorrecta (intento ${4 - k} de 5).`, resultado: 'fallido' })),
    e(60 * 24 * 6, { tipo: 'autorizacion', actor: 'Pedro Salinas Vega', actorSub: u('18'), sujeto: 'Pedro Salinas Vega', sujetoSub: u('18'), unidad: 'UT Amazonas', aplicativo: 'sgi-web', detalle: 'Intentó Contratos › Contratos › Firmar como Gestor de compras · UT Amazonas: DENEGADO.', resultado: 'denegado' }),
    e(60 * 24 * 9, { tipo: 'acceso_denegado', actor: 'Raúl Mendoza Cáceres', actorSub: u('22'), sujeto: 'Raúl Mendoza Cáceres', sujetoSub: u('22'), unidad: 'UT Cusco', aplicativo: 'cgc-web', detalle: 'Entró a Comités de compra (CGC) sin ningún perfil vigente.', resultado: 'denegado' }),
    e(60 * 24 * 4, { tipo: 'credencial_rechazada', actor: 'Elena Campos Ríos', actorSub: u('12'), sujeto: 'Elena Campos Ríos', sujetoSub: u('12'), unidad: 'Empresa A · RUC 20•••••4512', aplicativo: 'portal-proveedores', detalle: 'seg-api respondió 401: La credencial venció.', resultado: 'denegado' }),
    e(60 * 24 * 3, { tipo: 'acceso_denegado', actor: 'Carmen Aliaga Torres (como responsable de accesos de UT Amazonas)', actorSub: u('15'), sujeto: 'Sofía Núñez Arce', sujetoSub: u('30'), unidad: 'UT Cusco', detalle: 'Acción negada por falta de permiso o de alcance: suspender a una persona de otra unidad.', resultado: 'denegado' }),
    // Ingresos de los últimos 30 días (para el reporte de actividad)
    ...ingresosSemilla(ahora),
    e(60 * 24 * 20, { tipo: 'delegacion', actor: 'Lucía Ferrer Salas', sujeto: 'Carmen Aliaga Torres', sujetoSub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0015', unidad: 'UT Amazonas', detalle: 'La nombró responsable de accesos de la UT Amazonas por 180 días.', resultado: 'ok' }),
    e(60 * 24 * 40, { tipo: 'suspension', actor: 'Carmen Aliaga Torres', sujeto: 'Iván Prado Ruiz', sujetoSub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0031', unidad: 'UT Amazonas', detalle: 'Suspendida. Motivo: licencia sin goce por tres meses.', resultado: 'ok' }),
    ...[5, 4, 3, 2, 1].map((k) =>
      e(60 * 24 * 2 + k, { tipo: 'intento_fallido', actor: '(sin sesión)', sujeto: 'Sofía Núñez Arce', sujetoSub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0030', unidad: 'UT Cusco', ip: '198.51.100.66', detalle: `Contraseña incorrecta (intento ${6 - k} de 5).`, resultado: 'fallido' as const }),
    ),
    e(60 * 24 * 2, { tipo: 'bloqueo', actor: 'Sistema', sujeto: 'Sofía Núñez Arce', sujetoSub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0030', unidad: 'UT Cusco', ip: '198.51.100.66', detalle: 'Cuenta bloqueada al llegar a 5 intentos fallidos. Origen: 198.51.100.66.', resultado: 'ok' }),
    e(180, { tipo: 'ingreso', actor: 'Raúl Mendoza Cáceres', sujetoSub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0022', unidad: 'UT Cusco', ip: '198.51.100.140', dispositivo: 'App de campo · Android', detalle: 'Ingreso con contraseña y aplicación autenticadora.', resultado: 'ok' }),
    e(120, { tipo: 'ingreso', actor: 'Elena Campos Ríos', sujetoSub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0012', unidad: 'Empresa A · RUC 20•••••4512', ip: '203.0.113.80', dispositivo: 'Edge · Windows', detalle: 'Ingreso con contraseña y código al correo.', resultado: 'ok' }),
    e(50, { tipo: 'ingreso', actor: 'Carmen Aliaga Torres', sujetoSub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0015', unidad: 'UT Amazonas', ip: '198.51.100.23', dispositivo: 'Safari · iPhone', detalle: 'Ingreso con contraseña y código al correo.', resultado: 'ok' }),
    e(20, { tipo: 'ingreso', actor: 'Martín Rojas Vela', sujetoSub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0002', unidad: 'Sede central · UTI', ip: '198.51.100.7', dispositivo: 'Firefox · Ubuntu', detalle: 'Ingreso con contraseña y aplicación autenticadora.', resultado: 'ok' }),
  ];
}
