// Modelo de datos del prototipo. Todo es ficticio.

export type TipoUsuarioId = 'personal_pae' | 'miembro_cgc' | 'proveedor' | 'personal_campo';
export type MetodoFactor = 'correo' | 'app';
export type MetodoIngreso = 'cuenta_pae' | 'directorio';
export type EstadoIdentidad = 'pendiente' | 'activa' | 'suspendida' | 'baja';
export type TipoDocumento = 'DNI' | 'CE' | 'PAS' | 'CPP';
/** Grado académico: valor del catálogo general (secundaria, tecnico, bachiller…). */
export type GradoAcademico = string;
export type Sexo = 'F' | 'M';
export type Tono = 'neutra' | 'ok' | 'aviso' | 'peligro' | 'info' | 'marca';

export interface TipoUsuario {
  id: TipoUsuarioId;
  nombre: string;
  externo: boolean;
  descripcion: string;
}

// ---------- Esquema idp: quién eres ----------
export interface Identidad {
  sub: string; // identificador opaco: es lo único que viaja en la credencial
  codigo: string; // código corto para leer (u15)
  usuario: string;
  nombre: string; // nombre para mostrar: nombres y apellidos
  // Datos de la persona: sirven a los demás sistemas que se conecten después.
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  tipoDocumento?: TipoDocumento;
  numeroDocumento?: string;
  sexo?: Sexo;
  nacimiento?: string; // AAAA-MM-DD
  celular?: string;
  grado?: GradoAcademico;
  correo: string; // institucional y verificado: aquí llegan códigos, avisos y enlaces
  /** Opcional, solo para contactarle. No sirve para ingresar ni recibe códigos. */
  correoPersonal?: string;
  /** Foto cuadrada ya reducida (data URL JPEG de 256 px). */
  foto?: string;
  tipo: TipoUsuarioId;
  unidad: string;
  cargo: string;
  estado: EstadoIdentidad;
  bloqueada: boolean;
  bloqueadaEn?: number;
  fallidos: number;
  claveHash?: string;
  claveCambiada?: number;
  /** Tiene una contraseña temporal (su número de documento): al ingresar debe cambiarla. */
  debeCambiarClave?: boolean;
  claveTemporalVence?: number;
  /** Modalidad de trabajo (del catálogo general): presencial, teletrabajo… */
  modalidad?: string;
  factor: MetodoFactor | null; // segundo factor configurado
  totp?: string; // secreto TOTP (en producción, cifrado)
  totpUltimoPaso?: number; // el mismo código TOTP no sirve dos veces
  exigeAutenticador: boolean; // lo marca el seg-api cuando tiene un perfil del propio sistema de seguridad (RQ-AUT-03)
  idDirectorio?: string; // objectGUID simulado, solo personal interno (RQ-AUT-11)
  ultimoIngreso?: number;
  creado: number;
  creadoPor: string;
  solicitadoPor?: string; // sub del responsable de accesos que pidió el alta
  /** Su alta se rechazó: quedó de baja sin haber tenido cuenta, así que no se reactiva y su documento queda libre. */
  rechazada?: boolean;
}

export interface Politica {
  tipo: TipoUsuarioId;
  version: number;
  publicada: number;
  autor: string;
  sustento: string;
  dobleFactor: 'obligatorio' | 'opcional';
  metodos: MetodoFactor[];
  metodoIngreso: MetodoIngreso;
  sesionMin: number;
  inactividadMin: number;
  intentos: number;
  diasSinIngreso: number;
  /** Cómo recibe su primera contraseña quien ingresa con cuenta del PAE: un enlace al correo o su número de documento (que cambia al primer ingreso). */
  primeraClave?: 'enlace' | 'documento';
  sesionUnica: boolean; // una sola sesión a la vez por persona
  ventanaUnica: boolean; // una sola ventana o pestaña activa a la vez
}

export type EstadoSesion = 'activa' | 'cerrada' | 'anulada' | 'vencida';

export interface Sesion {
  sid: string;
  sub: string;
  inicio: number;
  ultimaActividad: number;
  venceMax: number;
  inactividadMin: number;
  amr: string[];
  dispositivo: string;
  tipoDispositivo: 'escritorio' | 'movil' | 'campo';
  ip: string;
  navegador: string; // identificador del navegador simulado
  estado: EstadoSesion;
  fin?: number;
  motivoFin?: string;
  clientes: string[];
  sinSenal?: boolean;
  anulacionPendiente?: boolean;
}

export interface ClienteOidc {
  clientId: string;
  nombre: string;
  descripcion: string;
  tipo: 'spa' | 'movil';
  uris: string[];
  urisSalida: string[];
  estado: 'activo' | 'inactivo';
  color: 'violeta' | 'turquesa' | 'ambar' | 'cielo' | 'rosa';
  inicio: string;
  ejecutable: boolean;
  creado: number;
  responsable?: string;
  /** Desde cuándo está de baja. */
  baja?: number;
}

export interface CuentaServicio {
  id: string;
  nombre: string;
  aplicativo: string;
  uso: string;
  alcance: string[];
  rotarDias: number;
  ultimaRotacion: number;
  versionSecreto: number;
  huella: string; // el idp guarda solo la huella; el valor vive en el almacén de secretos
  estado: 'activa' | 'suspendida';
  creado: number;
  /** Sistema al que se conecta. */
  destino?: string;
  /** Datos que usa, en palabras sencillas. */
  datos?: string[];
  /** También envía datos (si no, solo los lee). */
  envia?: boolean;
  /** Dirección de la API del otro sistema. */
  url?: string;
  /** La clave la dio el otro sistema (si no, la crea el SSO). */
  claveDada?: boolean;
  /** Para qué la usa la propia consola: traer los datos de una persona con su DNI. */
  consulta?: 'personas';
  /** Resultado de la última prueba. */
  prueba?: { t: number; ok: boolean; detalle: string };
}

export interface ClaveFirma {
  kid: string;
  alg: 'ES256';
  creada: number;
  estado: 'activa' | 'publicada' | 'retirada';
  publica: JsonWebKey;
  privada?: JsonWebKey; // en producción, en el almacén de secretos (P-11)
  retirada?: number;
}

export interface TxIngreso {
  id: string;
  sub: string;
  creado: number;
  vence: number;
  requiereFactor: boolean;
  metodos: MetodoFactor[];
  metodo: MetodoFactor | null;
  codigoHash?: string;
  codigoVence?: number;
  envios: number;
  ultimoEnvio?: number;
  totpUltimoPaso?: number;
  enrolar?: string; // secreto nuevo si debe registrar su aplicación
  via: MetodoIngreso;
  /** Ya comprobó quién es, pero antes de entrar debe cambiar su contraseña temporal. */
  cambiarClave?: boolean;
  amr?: string[];
  continuar?: string;
}

export interface CodigoAutorizacion {
  code: string;
  clientId: string;
  redirectUri: string;
  challenge: string;
  nonce?: string;
  sid: string;
  sub: string;
  vence: number;
  usado: boolean;
}

export interface EnlaceUnico {
  hash: string;
  sub: string;
  tipo: 'recuperar' | 'activar';
  vence: number;
  usado: boolean;
  /** Lo pidió la persona desde el ingreso o lo envió un administrador al reiniciar su contraseña. */
  origen?: 'persona' | 'admin';
}

export interface EstadoIdp {
  identidades: Identidad[];
  politicas: Politica[]; // todas las versiones
  clientes: ClienteOidc[];
  cuentas: CuentaServicio[];
  claves: ClaveFirma[];
  sesiones: Sesion[];
  txs: TxIngreso[];
  codigos: CodigoAutorizacion[];
  enlaces: EnlaceUnico[];
  directorioCaido: boolean;
  /** Versión de los datos de prueba de la persona ya completados (para migrar una sola vez). */
  datosPersona?: number;
}

// ---------- Esquema seg: qué puedes ----------
export interface PerfilCatalogo {
  id: string;
  app: string;
  nombre: string;
  descripcion: string;
  tipos: TipoUsuarioId[];
  privilegiado?: boolean;
  /** Acciones que otorga, como rutas MÓDULO/OPCIÓN/ACCIÓN de la estructura del aplicativo. */
  permisos?: string[];
}

// ---------- Estructura de un aplicativo: módulos › opciones › acciones ----------
export type EstadoRecurso = 'activo' | 'inactivo';
export interface AccionApp {
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
}
export interface OpcionApp {
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
  acciones: AccionApp[];
}
export interface ModuloApp {
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
  opciones: OpcionApp[];
}

/** Un perfil con el que la persona puede trabajar: un perfil en un ámbito, o la administración delegada. */
export interface OpcionPerfil {
  clave: string;
  app: string;
  perfil: string;
  nombre: string;
  ambito: string;
  descripcion: string;
  privilegiado: boolean;
  permisos: number;
  delegacion?: boolean;
}

export interface Asignacion {
  id: string;
  sub: string;
  perfil: string;
  ambito: string;
  desde: number;
  otorgadoPor: string;
  /** Si llegó por una regla de acceso (a un grupo), su código. */
  regla?: string;
  /** Fecha de fin, si el acceso es temporal. */
  hasta?: number;
  /** Cómo llegó. Si falta, se deduce (los datos anteriores no lo guardaban). */
  origen?: OrigenAcceso;
  /** Solicitud aprobada que lo originó. */
  solicitud?: string;
  /** Delegación temporal: el acceso del titular que se prestó y por qué. */
  reemplazo?: { aid: string; titular: string; motivo: string };
}

/** Cómo llegó un acceso: a mano, por su cargo, por un grupo, por una solicitud o prestado por otra persona. */
export type OrigenAcceso = 'directo' | 'cargo' | 'grupo' | 'solicitud' | 'reemplazo';

// ---------- Controles: combinaciones de perfiles prohibidas (separación de funciones) ----------
export interface Restriccion {
  id: string;
  /** Los dos perfiles que una misma persona no puede tener a la vez. */
  perfiles: [string, string];
  motivo: string;
  creada: number;
  creadaPor: string;
  estado: 'vigente' | 'retirada';
  retirada?: number;
  retiradaPor?: string;
}

// ---------- Notificaciones: qué se avisa y por dónde ----------
export type EventoAviso = 'solicitud_nueva' | 'solicitud_resultado' | 'alta_pendiente' | 'revision' | 'reemplazo' | 'conflicto';
export interface CanalAviso {
  sistema: boolean;
  correo: boolean;
}

// ---------- Unidades: la estructura del PAE ----------
export type TipoUnidadBase = 'sede' | 'oficina' | 'ut' | 'cgc' | 'empresa';
/** Los tipos que agrega el Oficial o el Administrador llevan el prefijo t-. */
export type TipoUnidad = TipoUnidadBase | `t-${string}`;
export interface TipoUnidadDef {
  id: TipoUnidad;
  nombre: string;
  plural: string;
  descripcion: string;
  /** Tipos de unidad de los que puede depender. Vacío: no depende de ninguna. */
  padre: TipoUnidad[];
  icono: string;
  /** Inicio de sus códigos: UT da UT-21. */
  codigo: string;
  /** Sus usuarios son de fuera del PAE: no tiene responsable de accesos propio, los registra la unidad de la que depende. */
  externos: boolean;
  /** Creado desde la consola (los del sistema no se editan). */
  propio?: boolean;
  creado?: number;
  creadoPor?: string;
}
export interface Unidad {
  id: string;
  /** Identifica a la unidad en cuentas, accesos y bitácora. */
  nombre: string;
  tipo: TipoUnidad;
  /** Nombre corto para tablas y reportes: UT-AMA, CGC-AMA1, OSI. */
  abreviatura?: string;
  /** Nombre de la unidad de la que depende. */
  padre?: string;
  codigo: string;
  /** Departamento (antes región). Provincia y distrito son opcionales. */
  region?: string;
  provincia?: string;
  distrito?: string;
  estado: 'activa' | 'inactiva';
  creada: number;
  creadaPor: string;
}

// ---------- Reglas de acceso: dar un perfil a un grupo de una vez ----------
export interface ReglaAcceso {
  id: string;
  perfil: string;
  tipos: TipoUsuarioId[];
  /** Unidades del grupo. Vacío = todas. */
  unidades: string[];
  /** propia = la unidad de cada persona; si no, un ámbito fijo. */
  ambito: string;
  /** También para quienes lleguen después a ese grupo. */
  automatica: boolean;
  /** Perfil por cargo: lo recibe quien tenga alguno de estos cargos. Vacío o ausente = cualquier cargo. */
  cargos?: string[];
  hasta?: number;
  motivo: string;
  creada: number;
  creadaPor: string;
  estado: 'vigente' | 'retirada';
}

// ---------- Revisión periódica de accesos (recertificación) ----------
export type DecisionRevision = 'mantener' | 'quitar';
export interface ItemRevision {
  /** Acceso revisado. */
  aid: string;
  sub: string;
  perfil: string;
  ambito: string;
  /** Quién decide: el responsable de accesos de la unidad o, si no hay o es privilegiado, un administrador. Nunca la propia persona. */
  revisor: string;
  decision?: DecisionRevision;
  decidido?: number;
  decididoPor?: string;
  /** Se resolvió al cerrar porque nadie respondió a tiempo. */
  sinRespuesta?: boolean;
}
export interface RevisionAccesos {
  id: string;
  nombre: string;
  /** Unidades que entran. Vacío = todas. */
  unidades: string[];
  /** Aplicativos que entran. Vacío = todos. */
  apps: string[];
  limite: number;
  /** Qué pasa al cerrar con lo que nadie revisó. */
  siNoResponde: DecisionRevision;
  creada: number;
  creadaPor: string;
  creadaPorSub: string;
  estado: 'abierta' | 'cerrada';
  cerrada?: number;
  cerradaPor?: string;
  items: ItemRevision[];
}

export interface PermisosDelegados {
  crear: boolean;
  suspender: boolean;
  baja: boolean;
  cerrarSesiones: boolean;
  asignarAccesos: boolean;
}

export interface Delegacion {
  id: string;
  sub: string;
  unidad: string;
  tipos: TipoUsuarioId[];
  permisos: PermisosDelegados;
  apps: string[];
  /** Perfiles exactos que puede dar. Si en un aplicativo no se eligió ninguno, puede dar todos los no privilegiados de ese aplicativo. */
  perfiles?: string[];
  hasta: number;
  otorgadoPor: string;
  creado: number;
  estado: 'vigente' | 'revocada';
}

export type EstadoSolicitud = 'pendiente' | 'aprobada' | 'rechazada' | 'cancelada';

/** Pedido de acceso a un perfil de un aplicativo. Lo decide otra persona (nunca quien lo pide ni el beneficiario). */
export interface SolicitudAcceso {
  id: string;
  sub: string;
  solicitante: string;
  perfil: string;
  ambito: string;
  justificacion: string;
  estado: EstadoSolicitud;
  creada: number;
  decididaPor?: string;
  decididaPorSub?: string;
  decidida?: number;
  comentario?: string;
  asignacion?: string;
}

export interface EstadoSeg {
  asignaciones: Asignacion[];
  delegaciones: Delegacion[];
  perfilesExtra?: PerfilCatalogo[]; // perfiles de aplicativos registrados desde la consola
  /** Perfiles editados desde la consola (cambios sobre los de la semilla). */
  perfilesEditados?: Record<string, Partial<PerfilCatalogo>>;
  estructuras?: Record<string, ModuloApp[]>;
  /** Perfil con el que trabaja cada persona en cada aplicativo, válido solo en esa sesión. */
  elecciones?: Record<string, { sid: string; clave: string }>;
  solicitudes?: SolicitudAcceso[];
  unidades?: Unidad[];
  /** Tipos de unidad agregados desde la consola. */
  tiposUnidad?: TipoUnidadDef[];
  reglas?: ReglaAcceso[];
  revisiones?: RevisionAccesos[];
  restricciones?: Restriccion[];
  /** Canales de cada aviso (si falta un evento, vale el de fábrica). */
  avisos?: Partial<Record<EventoAviso, CanalAviso>>;
  /** Versión de los datos de demostración (para completar lo nuevo sin borrar lo que ya hay). */
  versionDatos?: number;
}

// ---------- Bitácora (aud) ----------
export type TipoEvento =
  | 'ingreso'
  | 'salida'
  | 'intento_fallido'
  | 'bloqueo'
  | 'desbloqueo'
  | 'anulacion'
  | 'codigo_enviado'
  | 'acceso_aplicativo'
  | 'credencial_emitida'
  | 'credencial_rechazada'
  | 'cambio_clave'
  | 'reinicio_clave'
  | 'reinicio_factor'
  | 'datos_persona'
  | 'catalogo'
  | 'recuperacion'
  | 'alta'
  | 'suspension'
  | 'reactivacion'
  | 'baja'
  | 'politica'
  | 'aplicativo'
  | 'cuenta_servicio'
  | 'clave_firma'
  | 'delegacion'
  | 'acceso_perfil'
  | 'estructura'
  | 'cambio_perfil'
  | 'autorizacion'
  | 'acceso_denegado'
  | 'solicitud_acceso'
  | 'reporte'
  | 'unidad'
  | 'regla_acceso'
  | 'revision_accesos'
  | 'restriccion'
  | 'reemplazo'
  | 'notificaciones';

export interface Evento {
  id: string;
  t: number;
  tipo: TipoEvento;
  actor: string;
  actorSub?: string;
  sujeto?: string;
  sujetoSub?: string;
  unidad?: string;
  aplicativo?: string;
  ip?: string;
  dispositivo?: string;
  detalle: string;
  resultado: 'ok' | 'fallido' | 'denegado';
  antes?: string;
  despues?: string;
}

// ---------- Lo externo: el buzón y el teléfono de la persona ----------
export interface Correo {
  id: string;
  para: string;
  asunto: string;
  cuerpo: string;
  t: number;
  codigo?: string;
  enlace?: string;
  leido: boolean;
}

export interface CuentaAutenticador {
  etiqueta: string;
  usuario: string;
  secreto: string;
}

export interface Notificacion {
  id: string;
  sub: string;
  t: number;
  titulo: string;
  texto: string;
  tono: Tono;
  leida: boolean;
  enlace?: string;
}
