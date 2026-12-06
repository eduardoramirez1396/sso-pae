import { exigirMotivo } from './motivos';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Almacen, leer, guardar, pestana } from './persistencia';
import { DIA, MIN, Reloj, fechaHora } from './reloj';
import { Autenticador, Bitacora, Buzon, Notificaciones } from './externos';
import {
  b64url,
  codigoNumerico,
  firmarJwt,
  generarParClaves,
  HASH_RELLENO,
  hashClave,
  hex,
  Jwk,
  pasoTotp,
  secretoTotp,
  sha256,
  tokenAleatorio,
  totp,
  uuid,
  verificarClave,
} from './cripto';
import {
  ClaveFirma,
  ClienteOidc,
  CuentaServicio,
  EstadoIdp,
  Identidad,
  MetodoFactor,
  MetodoIngreso,
  Politica,
  Sesion,
  TipoDocumento,
  TipoUsuario,
  TipoUsuarioId,
  TxIngreso,
} from './modelo';
import { camposPersona, completarDemo, DatosPersona, VERSION_DATOS_PERSONA, datosDe, errorCorreoPersonal, errorFoto, limpiarPersona, problemaPersona, reniecDemo } from './persona';
import {
  AUDIENCIA_API,
  CLAVE_DEMO,
  CONEXIONES_SEMILLA,
  clientesSemilla,
  conexionReniec,
  cuentasSemilla,
  EMISOR,
  esExterno,
  eventosSemilla,
  nombreTipo,
  personasSemilla,
  conectarTiposUsuario,
  textoCatalogo,
  tipoUsuarioDef,
  todosTiposUsuario,
  politicasSemilla,
  sesionesSemilla,
  sinTildes,
} from './semilla';

/** Cada cuántos días se puede pedir cambiar la clave de una conexión. */
export const PLAZOS_CLAVE = [30, 60, 90, 180];

/** Lo que se llena al crear o editar una conexión entre sistemas. */
export interface DatosConexion {
  id?: string;
  nombre: string;
  aplicativo: string;
  destino: string;
  datos: string[];
  envia: boolean;
  uso: string;
  rotarDias: number;
  url: string;
  /** Se escribió una clave: viaja aparte y solo en memoria (clavesPorGuardar). */
  conClave?: boolean;
}

/** De la consola o de un aplicativo registrado. */
export type RespuestaPersona = { ok: true; datos: NonNullable<ReturnType<typeof reniecDemo>> } | { ok: false; motivo: 'sin_conexion' | 'falla' | 'no_figura' };

export const APP_CONSOLA = { clientId: 'consola', nombre: 'Consola de seguridad' };

export interface EstadoConexion {
  id: 'ok' | 'falla' | 'por_vencer' | 'sin_probar' | 'desactivada';
  t: string;
  detalle: string;
  arreglo?: 'clave';
}

/** Parámetros fijos del ingreso (en producción, configuración del idp). */
export const PARAMETROS = {
  codigoVigenciaMin: 5,
  reenviosMax: 3,
  esperaReenvioSeg: 30,
  txMin: 10,
  avisoSesionMin: 2,
  codigoAutorizacionSeg: 60,
  enlaceRecuperarMin: 30,
  enlaceActivarHoras: 24,
  claveTemporalHoras: 72,
  claveMinima: 12,
};

export const IP_LOCAL = '203.0.113.24';
const MENSAJE_GENERICO = 'No pudimos validar tus datos. Revisa el usuario y la contraseña e inténtalo de nuevo.';

export interface Actor {
  nombre: string;
  sub: string;
  comoOrganizador?: string;
}

export type ResIngreso =
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'no_disponible'; mensaje: string }
  | { tipo: 'factor'; txId: string }
  | { tipo: 'listo'; destino: string };

export const RUTA_NUEVA_CLAVE = '/sso/nueva-clave';
/** Primera pantalla después de ingresar. */
export const RUTA_SISTEMAS = '/sistemas';

export interface EstadoClave {
  tipo: 'red' | 'creada' | 'temporal' | 'temporal_vencida' | 'pendiente' | 'vencida';
  origen?: 'activar' | 'reinicio';
  vence?: number;
  cambiada?: number;
}

export type ResAutorizar =
  | { tipo: 'error'; titulo: string; mensaje: string; codigo: string }
  | { tipo: 'ingreso'; motivo?: string }
  | { tipo: 'redirigir'; url: string; code?: string; sid?: string };

export type ResToken =
  | { ok: true; id_token: string; access_token: string; token_type: 'Bearer'; expires_in: number; scope: string }
  | { ok: false; status: number; error: string; error_description: string };

export interface Impacto {
  personasActivas: number;
  nuevasConFactor: number;
  debenRegistrarApp: number;
  sesionesAbiertas: number;
  sesionesSinFactor: number;
  sesionesAcortadas: number;
  cercaDelBloqueo: number;
  lineas: string[];
}

export const enmascararCorreo = (c: string): string => {
  const [u, d] = c.split('@');
  return `${u.slice(0, 1)}${'•'.repeat(Math.max(3, u.length - 1))}@${d ?? ''}`;
};
const enmascarar = (t: string): string => (t.length <= 2 ? '••' : `${t.slice(0, 2)}${'•'.repeat(Math.min(6, t.length - 2))}`);

export function describirAmr(amr: string[], via: MetodoIngreso = 'cuenta_pae'): string {
  const base = via === 'directorio' ? 'contraseña de red (directorio)' : 'contraseña';
  return amr.includes('otp') ? `${base} y segundo factor` : `${base}, sin segundo factor`;
}

export function dispositivoActual(): { nombre: string; tipo: Sesion['tipoDispositivo'] } {
  const ua = navigator.userAgent;
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  const so = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'otro sistema';
  const movil = /iPhone|Android|Mobile/.test(ua) || window.matchMedia('(max-width: 640px)').matches;
  return { nombre: `${nav} · ${so} (este navegador)`, tipo: movil ? 'movil' : 'escritorio' };
}

/** Texto para la bitácora: cuántas sesiones se anularon. */
function sesionesAnuladas(n: number): string {
  return n ? ` ${n === 1 ? 'Se anuló 1 sesión' : `Se anularon ${n} sesiones`}.` : '';
}

/**
 * El servicio de identidad (idp) simulado. Responde quién eres: cuentas, contraseña,
 * doble factor, sesiones y emisión de la credencial OIDC. No sabe de perfiles ni permisos.
 */
@Injectable({ providedIn: 'root' })
export class Idp {
  private readonly reloj = inject(Reloj);
  private readonly bitacora = inject(Bitacora);
  private readonly buzon = inject(Buzon);
  private readonly autenticador = inject(Autenticador);
  private readonly notificaciones = inject(Notificaciones);

  private readonly almacen = new Almacen<EstadoIdp>('idp', () => ({
    identidades: [],
    politicas: [],
    clientes: [],
    cuentas: [],
    claves: [],
    sesiones: [],
    txs: [],
    codigos: [],
    enlaces: [],
    directorioCaido: false,
  }));
  /** El almacén de secretos (P-11): el idp solo guarda la huella del secreto. */
  private readonly boveda = new Almacen<Record<string, string>>('boveda', () => ({}));
  /** La cookie del SSO en este navegador. */
  private readonly cookie = new Almacen<string | null>('cookie-sso', () => null);

  readonly estado = this.almacen.valor;
  readonly listo = signal(false);
  readonly navegador: string;

  readonly identidades = computed(() => this.estado().identidades);
  readonly clientes = computed(() => this.estado().clientes);
  readonly cuentas = computed(() => this.estado().cuentas);
  readonly claves = computed(() => [...this.estado().claves].sort((a, b) => b.creada - a.creada));
  readonly sesiones = computed(() => this.estado().sesiones);
  readonly sid = this.cookie.valor.asReadonly();

  readonly sesionActual = computed<Sesion | null>(() => {
    const sid = this.cookie.valor();
    return sid ? (this.estado().sesiones.find((s) => s.sid === sid && s.estado === 'activa') ?? null) : null;
  });
  readonly personaActual = computed<Identidad | null>(() => {
    const s = this.sesionActual();
    return s ? (this.identidad(s.sub) ?? null) : null;
  });
  private readonly _tiposUsuario = conectarTiposUsuario(() => this.estado().tiposUsuario ?? []);
  /** Los del sistema y los creados en Catálogos generales. */
  readonly tiposUsuario = computed(() => todosTiposUsuario());
  /** Los que se ofrecen al registrar o cambiar a una persona. */
  readonly tiposActivos = computed(() => this.tiposUsuario().filter((t) => !t.inactivo));
  readonly politicasVigentes = computed(() => {
    const mapa = new Map<TipoUsuarioId, Politica>();
    for (const p of this.estado().politicas) {
      const actual = mapa.get(p.tipo);
      if (!actual || p.version > actual.version) mapa.set(p.tipo, p);
    }
    return mapa;
  });


  constructor() {
    let nav = leer<string | null>('navegador', null);
    if (!nav) {
      nav = uuid();
      guardar('navegador', nav);
    }
    this.navegador = nav;
  }

  // =====================================================================
  // Carga inicial
  // =====================================================================
  /** Prototipo: al volver a abrirlo, las sesiones de las otras personas siguen vivas (unas en línea, otras inactivas). */
  private reanimarSesiones(): void {
    const ahora = this.reloj.ahora();
    const propia = this.sid();
    const hace = [2, 7, 26, 1, 48, 4, 12, 3];
    this.almacen.mutar((e) => {
      let k = 0;
      for (const s of e.sesiones) {
        if (s.estado !== 'activa' || s.sid === propia) continue;
        const dur = s.venceMax - s.inicio;
        s.inicio = ahora - Math.min(dur * 0.4, 3 * 3_600_000);
        s.venceMax = s.inicio + dur;
        s.ultimaActividad = ahora - (s.sinSenal ? 95 : hace[k++ % hace.length]) * 60_000;
      }
    });
  }

  async iniciar(): Promise<void> {
    if (this.almacen.existe() && this.estado().identidades.length > 0) {
      // Las cuentas guardadas antes de pedir los datos de la persona reciben datos de prueba.
      if ((this.estado().datosPersona ?? 0) < VERSION_DATOS_PERSONA)
        this.almacen.mutar((e) => {
          e.identidades = e.identidades.map(completarDemo);
          e.datosPersona = VERSION_DATOS_PERSONA;
        });
      await this.completarConexiones();
      this.aplicarReglaDocumento();
      this.reanimarSesiones();
      this.listo.set(true);
      return;
    }
    const ahora = this.reloj.ahora();
    const personas = personasSemilla(ahora);
    const hashes = await Promise.all(personas.map(() => hashClave(CLAVE_DEMO)));
    const cuentasTel: { etiqueta: string; usuario: string; secreto: string }[] = [];
    personas.forEach((p, i) => {
      p.claveHash = hashes[i];
      if (p.factor === 'app') {
        p.totp = secretoTotp();
        cuentasTel.push({ etiqueta: `SGI-PAE (${p.usuario})`, usuario: p.usuario, secreto: p.totp });
      }
    });
    this.autenticador.fijar(cuentasTel);
    const politicas = politicasSemilla(ahora);
    const par = await generarParClaves();
    const kid = `sgi-${new Date(ahora).toISOString().slice(0, 10)}-a`;
    const claves: ClaveFirma[] = [{ kid, alg: 'ES256', creada: ahora - 30 * DIA, estado: 'activa', publica: par.publica, privada: par.privada }];
    const boveda: Record<string, string> = {};
    const cuentas: CuentaServicio[] = [];
    for (const c of cuentasSemilla(ahora)) {
      const secreto = tokenAleatorio(32);
      boveda[c.id] = secreto;
      cuentas.push({ ...c, huella: await this.huella(secreto) });
    }
    this.boveda.fijar(boveda);
    const pol = (t: TipoUsuarioId) => politicas.find((p) => p.tipo === t)!;
    const sesiones: Sesion[] = sesionesSemilla(ahora, 'otro-navegador').map((s) => {
      const tipo = personas.find((p) => p.sub === s.sub)?.tipo ?? 'personal_pae';
      return { ...s, venceMax: s.inicio + pol(tipo).sesionMin * MIN, inactividadMin: pol(tipo).inactividadMin };
    });
    this.almacen.fijar({
      identidades: personas,
      politicas,
      clientes: clientesSemilla(ahora),
      cuentas,
      claves,
      sesiones,
      txs: [],
      codigos: [],
      enlaces: [],
      directorioCaido: false,
      datosPersona: VERSION_DATOS_PERSONA,
    });
    await this.completarConexiones();
    this.bitacora.cargar(eventosSemilla(ahora));
    this.listo.set(true);
  }

  /** Las conexiones de prueba guardadas antes de tener destino, datos y resultado de la prueba los reciben una sola vez. */
  private async completarConexiones(): Promise<void> {
    const ahora = this.reloj.ahora();
    if (this.estado().cuentas.some((c) => !c.destino && CONEXIONES_SEMILLA[c.id]))
      this.almacen.mutar((e) => {
        for (const c of e.cuentas) if (!c.destino && CONEXIONES_SEMILLA[c.id]) Object.assign(c, CONEXIONES_SEMILLA[c.id], { prueba: { t: ahora - 3 * 3_600_000, ok: true, detalle: 'Respondió bien.' } });
      });
    if (this.estado().cuentas.some((c) => c.consulta === 'personas')) return;
    const c = conexionReniec(ahora);
    let n = 5;
    while (this.conexion(`CS-${String(n).padStart(2, '0')}`)) n++;
    const id = `CS-${String(n).padStart(2, '0')}`;
    const clave = tokenAleatorio(32);
    const huella = await this.huella(clave);
    this.boveda.mutar((b) => (b[id] = clave));
    this.almacen.mutar((e) => e.cuentas.push({ ...c, id, huella }));
  }

  // =====================================================================
  // Consultas
  // =====================================================================
  identidad(sub: string): Identidad | undefined {
    return this.estado().identidades.find((i) => i.sub === sub);
  }

  porUsuario(identificador: string): Identidad | undefined {
    const t = identificador.trim().toLowerCase();
    return this.estado().identidades.find((i) => i.usuario === t || i.correo.toLowerCase() === t);
  }

  /** Quién usa ya un correo: como usuario, como institucional o como personal. Para avisar duplicados. */
  duenoCorreo(correo: string, salvo?: string): Identidad | undefined {
    const t = correo.trim().toLowerCase();
    if (!t) return undefined;
    return this.estado().identidades.find((i) => i.sub !== salvo && (i.usuario === t || i.correo.toLowerCase() === t || i.correoPersonal?.toLowerCase() === t));
  }

  /**
   * Quién tiene ya ese documento (el documento identifica a la persona: no puede haber dos cuentas con el mismo).
   * Una cuenta dada de baja también cuenta: si la persona vuelve, se reactiva la suya. Solo un alta rechazada lo deja libre.
   */
  porDocumento(tipo: TipoDocumento, numero: string): Identidad | undefined {
    const n = numero.replace(/\s+/g, '').toUpperCase();
    return n ? this.estado().identidades.find((i) => i.tipoDocumento === tipo && i.numeroDocumento === n && !(i.estado === 'baja' && i.rechazada)) : undefined;
  }

  /** Por dónde ingresa: con su cuenta de red (la contraseña la gestiona la UTI) o con su cuenta del SGI-PAE. */
  viaIngreso(i: Identidad): MetodoIngreso {
    return this.politica(i.tipo).metodoIngreso === 'directorio' && !esExterno(i.tipo) && !!i.idDirectorio ? 'directorio' : 'cuenta_pae';
  }

  /** En qué está su contraseña, para explicarlo en su ficha. */
  estadoClave(i: Identidad): EstadoClave {
    if (this.viaIngreso(i) === 'directorio') return { tipo: 'red' };
    if (i.claveHash && i.debeCambiarClave) return { tipo: (i.claveTemporalVence ?? 0) > this.reloj.ahora() ? 'temporal' : 'temporal_vencida', vence: i.claveTemporalVence };
    if (i.claveHash) return { tipo: 'creada', cambiada: i.claveCambiada };
    const enlaces = this.estado().enlaces.filter((e) => e.sub === i.sub && !e.usado);
    const ultimo = enlaces.sort((a, b) => b.vence - a.vence)[0];
    const origen = ultimo?.tipo === 'activar' || !ultimo ? 'activar' : 'reinicio';
    if (ultimo && ultimo.vence > this.reloj.ahora()) return { tipo: 'pendiente', origen, vence: ultimo.vence };
    return { tipo: 'vencida', origen, vence: ultimo?.vence };
  }

  /** Cómo recibirá su contraseña al crear la cuenta o al reiniciarla. */
  modoClave(i: Identidad): 'red' | 'documento' | 'enlace' {
    if (this.viaIngreso(i) === 'directorio') return 'red';
    return this.politica(i.tipo).primeraClave === 'documento' && !!i.numeroDocumento ? 'documento' : 'enlace';
  }

  politica(tipo: TipoUsuarioId): Politica {
    return this.politicasVigentes().get(tipo)!;
  }

  versionesDe(tipo: TipoUsuarioId): Politica[] {
    return this.estado()
      .politicas.filter((p) => p.tipo === tipo)
      .sort((a, b) => b.version - a.version);
  }

  cliente(clientId: string): ClienteOidc | undefined {
    return this.estado().clientes.find((c) => c.clientId === clientId);
  }

  sesion(sid: string): Sesion | undefined {
    return this.estado().sesiones.find((s) => s.sid === sid);
  }

  sesionesDe(sub: string): Sesion[] {
    return this.estado()
      .sesiones.filter((s) => s.sub === sub)
      .sort((a, b) => b.inicio - a.inicio);
  }

  /** Lo que una aplicación consulta para saber si la sesión sigue viva (cierre por canal de servidor, simulado). */
  sesionVigente(sid: string): boolean {
    const s = this.sesion(sid);
    return !!s && s.estado === 'activa' && !s.anulacionPendiente && this.restante(s).ms > 0;
  }

  restante(s: Sesion): { ms: number; motivo: 'inactividad' | 'maximo' } {
    const porInactividad = s.ultimaActividad + s.inactividadMin * MIN;
    const fin = Math.min(s.venceMax, porInactividad);
    return { ms: fin - this.reloj.ahora(), motivo: porInactividad < s.venceMax ? 'inactividad' : 'maximo' };
  }

  claveActiva(): ClaveFirma {
    return this.estado().claves.find((c) => c.estado === 'activa')!;
  }

  /** JWKS: solo claves públicas, activas o todavía publicadas para verificar. */
  jwks(): { keys: Jwk[] } {
    return {
      keys: this.estado()
        .claves.filter((c) => c.estado !== 'retirada')
        .map((c) => ({ kty: 'EC', crv: 'P-256', x: c.publica.x!, y: c.publica.y!, kid: c.kid, use: 'sig', alg: 'ES256' })),
    };
  }

  descubrimiento(): Record<string, unknown> {
    return {
      issuer: EMISOR,
      authorization_endpoint: `${EMISOR}/connect/authorize`,
      token_endpoint: `${EMISOR}/connect/token`,
      end_session_endpoint: `${EMISOR}/connect/logout`,
      jwks_uri: `${EMISOR}/.well-known/jwks.json`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'client_credentials'],
      code_challenge_methods_supported: ['S256'],
      id_token_signing_alg_values_supported: ['ES256'],
      scopes_supported: ['openid', 'profile'],
      claims_supported: ['sub', 'name', 'tipo_usuario', 'amr', 'sid', 'auth_time', 'iss', 'aud', 'exp', 'iat', 'nonce'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_basic'],
    };
  }

  motivoUltimoCierre(): string | null {
    const sid = this.cookie.valor();
    if (!sid) return null;
    const s = this.sesion(sid);
    if (!s || s.estado === 'activa') return null;
    return s.motivoFin ?? null;
  }

  olvidarCookie(): void {
    this.cookie.fijar(null);
  }

  directorioCaido(): boolean {
    return this.estado().directorioCaido;
  }

  fijarDirectorioCaido(v: boolean): void {
    this.almacen.mutar((e) => (e.directorioCaido = v));
  }

  // =====================================================================
  // Ingreso: contraseña
  // =====================================================================
  async ingresar(identificador: string, clave: string, continuar?: string): Promise<ResIngreso> {
    const id = this.porUsuario(identificador);
    const disp = dispositivoActual().nombre;
    if (!id) {
      await verificarClave(clave, HASH_RELLENO); // mismo tiempo de respuesta que una cuenta real
      this.bitacora.registrar({ tipo: 'intento_fallido', actor: '(sin sesión)', ip: IP_LOCAL, dispositivo: disp, detalle: `Identificador no reconocido (${enmascarar(identificador.trim())}).`, resultado: 'fallido' });
      return { tipo: 'error', mensaje: MENSAJE_GENERICO };
    }
    const pol = this.politica(id.tipo);
    const via: MetodoIngreso = pol.metodoIngreso === 'directorio' && !esExterno(id.tipo) && id.idDirectorio ? 'directorio' : 'cuenta_pae';
    if (via === 'directorio' && this.estado().directorioCaido) {
      this.bitacora.registrar({ tipo: 'intento_fallido', actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, dispositivo: disp, detalle: 'El directorio institucional no respondió. No se ofrece otra forma de ingresar.', resultado: 'fallido' });
      return { tipo: 'no_disponible', mensaje: 'El ingreso con cuenta de red no está disponible en este momento. Inténtalo más tarde o avisa a la mesa de ayuda.' };
    }
    // Directorio simulado: comprueba la contraseña de red sin que el idp la guarde.
    const correcta = via === 'directorio' ? (await verificarClave(clave, HASH_RELLENO), clave === CLAVE_DEMO) : id.claveHash ? await verificarClave(clave, id.claveHash) : (await verificarClave(clave, HASH_RELLENO), false);
    const base = { actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, dispositivo: disp };
    if (id.bloqueada) {
      this.bitacora.registrar({ ...base, tipo: 'intento_fallido', detalle: 'Intento sobre una cuenta bloqueada: no se emite credencial.', resultado: 'fallido' });
      return { tipo: 'error', mensaje: MENSAJE_GENERICO };
    }
    if (id.estado !== 'activa') {
      this.bitacora.registrar({ ...base, tipo: 'intento_fallido', detalle: `Intento sobre una cuenta ${id.estado === 'baja' ? 'dada de baja' : id.estado === 'pendiente' ? 'por aprobar' : 'suspendida'}.`, resultado: 'fallido' });
      return { tipo: 'error', mensaje: MENSAJE_GENERICO };
    }
    if (!correcta) {
      this.registrarFallo(id, via === 'directorio' ? 'Contraseña de red incorrecta' : 'Contraseña incorrecta');
      return { tipo: 'error', mensaje: MENSAJE_GENERICO };
    }
    if (id.debeCambiarClave && (id.claveTemporalVence ?? 0) <= this.reloj.ahora()) {
      this.bitacora.registrar({ ...base, tipo: 'intento_fallido', detalle: 'Usó su contraseña temporal después de que venció.', resultado: 'fallido' });
      return { tipo: 'error', mensaje: 'Tu contraseña temporal venció. Pide al administrador que la renueve.' };
    }
    const requiere = exigeFactor(pol) || id.factor !== null;
    if (!requiere) return this.completar(id, ['pwd'], via, continuar);
    let metodos: MetodoFactor[] = id.exigeAutenticador ? ['app'] : pol.metodos.length ? [...pol.metodos] : ['correo'];
    if (id.exigeAutenticador === false && !metodos.length) metodos = ['correo'];
    let metodo: MetodoFactor = id.factor && metodos.includes(id.factor) ? id.factor : metodos[0];
    if (metodo === 'app' && !id.totp && metodos.includes('correo') && !id.exigeAutenticador) metodo = 'correo';
    const ahora = this.reloj.ahora();
    const tx: TxIngreso = {
      id: uuid(),
      sub: id.sub,
      creado: ahora,
      vence: ahora + PARAMETROS.txMin * MIN,
      requiereFactor: true,
      metodos,
      metodo,
      envios: 0,
      via,
      continuar: this.destinoSeguro(continuar),
      enrolar: metodo === 'app' && !id.totp ? secretoTotp() : undefined,
    };
    this.almacen.mutar((e) => {
      e.txs = e.txs.filter((t) => t.sub !== id.sub && t.vence > ahora);
      e.txs.push(tx);
    });
    pestana.guardar('tx', tx.id);
    if (metodo === 'correo') await this.enviarCodigo(tx.id);
    return { tipo: 'factor', txId: tx.id };
  }

  private registrarFallo(id: Identidad, motivo: string): { bloqueada: boolean; restantes: number } {
    const pol = this.politica(id.tipo);
    const n = id.fallidos + 1;
    const bloquear = n >= pol.intentos;
    const disp = dispositivoActual().nombre;
    this.almacen.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.fallidos = n;
      if (bloquear) {
        x.bloqueada = true;
        x.bloqueadaEn = this.reloj.ahora();
      }
    });
    const base = { actor: '(sin sesión)', sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, dispositivo: disp };
    this.bitacora.registrar({ ...base, tipo: 'intento_fallido', detalle: `${motivo} (intento ${n} de ${pol.intentos}).`, resultado: 'fallido' });
    if (bloquear) {
      this.bitacora.registrar({ ...base, actor: 'Sistema', tipo: 'bloqueo', detalle: `Cuenta bloqueada al llegar a ${pol.intentos} intentos fallidos. Origen: ${IP_LOCAL} · ${disp}.`, resultado: 'ok' });
      this.buzon.enviar({ para: id.correo, asunto: 'Tu cuenta del SGI-PAE se bloqueó', cuerpo: `Hola, ${id.nombre}.\n\nTu cuenta se bloqueó por seguridad después de ${pol.intentos} intentos fallidos desde ${IP_LOCAL}.\n\nPara volver a ingresar, pide el desbloqueo al oficial de seguridad. Si no fuiste tú, avísale cuanto antes.` });
    }
    return { bloqueada: bloquear, restantes: Math.max(0, pol.intentos - n) };
  }

  // =====================================================================
  // Ingreso: segundo factor
  // =====================================================================
  tx(id: string | null): TxIngreso | undefined {
    if (!id) return undefined;
    return this.estado().txs.find((t) => t.id === id);
  }

  async enviarCodigo(txId: string): Promise<{ ok: boolean; mensaje: string }> {
    const tx = this.tx(txId);
    const ahora = this.reloj.ahora();
    if (!tx || ahora > tx.vence) return { ok: false, mensaje: 'Tu ingreso venció. Vuelve a empezar.' };
    const id = this.identidad(tx.sub)!;
    if (tx.envios >= PARAMETROS.reenviosMax + 1) return { ok: false, mensaje: `Llegaste al límite de ${PARAMETROS.reenviosMax} reenvíos. Vuelve a empezar el ingreso.` };
    if (tx.ultimoEnvio && ahora - tx.ultimoEnvio < PARAMETROS.esperaReenvioSeg * 1000) {
      const s = Math.ceil((PARAMETROS.esperaReenvioSeg * 1000 - (ahora - tx.ultimoEnvio)) / 1000);
      return { ok: false, mensaje: `Espera ${s} s para pedir otro código.` };
    }
    const codigo = codigoNumerico(6);
    const hash = hex(await sha256(`${tx.id}:${codigo}`));
    this.almacen.mutar((e) => {
      const t = e.txs.find((x) => x.id === txId)!;
      t.codigoHash = hash; // un código nuevo anula el anterior
      t.codigoVence = ahora + PARAMETROS.codigoVigenciaMin * MIN;
      t.envios += 1;
      t.ultimoEnvio = ahora;
      t.metodo = 'correo';
    });
    // El correo sale directo del idp al servidor de correo (no por la cola de notificaciones).
    this.buzon.enviar({
      para: id.correo,
      asunto: 'Tu código de ingreso al SGI-PAE',
      cuerpo: `Hola, ${id.nombre}.\n\nTu código para ingresar es ${codigo}. Vence en ${PARAMETROS.codigoVigenciaMin} minutos y sirve una sola vez.\n\nSi no intentaste ingresar, no compartas este código y avisa al oficial de seguridad.`,
      codigo,
    });
    const envio = tx.envios + 1;
    this.bitacora.registrar({ tipo: 'codigo_enviado', actor: 'Sistema', sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, detalle: `Código de un solo uso enviado a ${enmascararCorreo(id.correo)} (envío ${envio} de ${PARAMETROS.reenviosMax + 1}). El código no se registra.`, resultado: 'ok' });
    return { ok: true, mensaje: `Te enviamos un código a ${enmascararCorreo(id.correo)}.` };
  }

  cambiarMetodo(txId: string, metodo: MetodoFactor): void {
    const tx = this.tx(txId);
    if (!tx || !tx.metodos.includes(metodo)) return;
    const id = this.identidad(tx.sub)!;
    this.almacen.mutar((e) => {
      const t = e.txs.find((x) => x.id === txId)!;
      t.metodo = metodo;
      t.enrolar = metodo === 'app' && !id.totp ? (t.enrolar ?? secretoTotp()) : undefined;
    });
  }

  async verificarFactor(txId: string, entrada: string): Promise<{ ok: true; destino: string } | { ok: false; mensaje: string; bloqueada?: boolean; reiniciar?: boolean }> {
    const tx = this.tx(txId);
    const ahora = this.reloj.ahora();
    if (!tx || ahora > tx.vence) return { ok: false, mensaje: 'Tu ingreso venció. Vuelve a empezar.', reiniciar: true };
    const id = this.identidad(tx.sub)!;
    if (id.bloqueada) return { ok: false, mensaje: 'Tu cuenta está bloqueada. Pide el desbloqueo al oficial de seguridad.', bloqueada: true, reiniciar: true };
    const codigo = entrada.replace(/\D/g, '');
    let valido = false;
    if (tx.metodo === 'correo') {
      if (!tx.codigoHash) return { ok: false, mensaje: 'Pide un código nuevo para continuar.' };
      if (ahora > (tx.codigoVence ?? 0)) return { ok: false, mensaje: 'El código venció. Pide uno nuevo.' };
      valido = hex(await sha256(`${tx.id}:${codigo}`)) === tx.codigoHash;
      if (valido) this.almacen.mutar((e) => (e.txs.find((x) => x.id === txId)!.codigoHash = undefined)); // un solo uso
    } else {
      const secreto = tx.enrolar ?? id.totp;
      if (!secreto) return { ok: false, mensaje: 'No tienes una aplicación autenticadora registrada.' };
      const paso = pasoTotp(ahora);
      const ultimo = id.totpUltimoPaso ?? -1;
      for (const p of [paso - 1, paso, paso + 1]) {
        if (p > ultimo && (await totp(secreto, p * 30_000)) === codigo) {
          valido = true;
          this.almacen.mutar((e) => (e.identidades.find((i) => i.sub === id.sub)!.totpUltimoPaso = p));
          break;
        }
      }
    }
    if (!valido) {
      const r = this.registrarFallo(id, tx.metodo === 'correo' ? 'Código del correo incorrecto' : 'Código de la aplicación incorrecto');
      if (r.bloqueada) {
        this.almacen.mutar((e) => (e.txs = e.txs.filter((t) => t.id !== txId)));
        return { ok: false, mensaje: 'Tu cuenta se bloqueó por seguridad. Pide el desbloqueo al oficial de seguridad.', bloqueada: true, reiniciar: true };
      }
      return { ok: false, mensaje: `El código no es correcto. Te quedan ${r.restantes} ${r.restantes === 1 ? 'intento' : 'intentos'} antes de que la cuenta se bloquee.` };
    }
    this.almacen.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      if (tx.enrolar) {
        x.totp = tx.enrolar;
        x.factor = 'app';
      } else if (x.factor === null) x.factor = tx.metodo;
      e.txs = e.txs.filter((t) => t.id !== txId);
    });
    pestana.borrar('tx');
    const r = this.completar(this.identidad(id.sub)!, ['pwd', 'otp'], tx.via, tx.continuar);
    return { ok: true, destino: r.tipo === 'listo' ? r.destino : RUTA_SISTEMAS };
  }

  private completar(id: Identidad, amr: string[], via: MetodoIngreso, continuar?: string): ResIngreso {
    if (id.debeCambiarClave) {
      // Ya comprobó quién es, pero no entra hasta cambiar su contraseña temporal.
      const ahora = this.reloj.ahora();
      const tx: TxIngreso = { id: uuid(), sub: id.sub, creado: ahora, vence: ahora + PARAMETROS.txMin * MIN, requiereFactor: false, metodos: [], metodo: null, envios: 0, via, continuar: this.destinoSeguro(continuar), cambiarClave: true, amr };
      this.almacen.mutar((e) => {
        e.txs = e.txs.filter((t) => t.sub !== id.sub && t.vence > ahora);
        e.txs.push(tx);
      });
      pestana.guardar('tx', tx.id);
      return { tipo: 'listo', destino: RUTA_NUEVA_CLAVE };
    }
    this.crearSesion(id, amr, via);
    const destino = this.destinoSeguro(continuar) ?? RUTA_SISTEMAS;
    if (destino.startsWith('/sso/authorize')) pestana.guardar('recien-ingreso', true);
    return { tipo: 'listo', destino };
  }

  /** Solo rutas internas: evita redirecciones abiertas. */
  destinoSeguro(destino?: string | null): string | undefined {
    if (!destino) return undefined;
    return /^\/(?![/\\])[^\s\\]*$/.test(destino) ? destino : undefined;
  }

  private crearSesion(id: Identidad, amr: string[], via: MetodoIngreso): Sesion {
    const pol = this.politica(id.tipo);
    const ahora = this.reloj.ahora();
    const previa = this.sesionActual();
    if (previa) this.finalizarSesion(previa.sid, 'cerrada', 'Se abrió otra sesión en este navegador', { nombre: 'Sistema', sub: '' });
    if (pol.sesionUnica) {
      for (const otra of this.estado().sesiones.filter((s) => s.sub === id.sub && s.estado === 'activa')) {
        this.finalizarSesion(otra.sid, 'anulada', 'Ingreso desde otro dispositivo: una sola sesión a la vez', { nombre: 'Sistema', sub: '' });
        this.notificaciones.avisar(id.sub, 'Cerramos tu otra sesión', `Tu sesión en ${otra.dispositivo} se cerró porque ingresaste desde otro dispositivo. Si no fuiste tú, cambia tu contraseña.`, 'aviso', '/cuenta');
      }
    }
    const disp = dispositivoActual();
    const s: Sesion = {
      sid: uuid(),
      sub: id.sub,
      inicio: ahora,
      ultimaActividad: ahora,
      venceMax: ahora + pol.sesionMin * MIN,
      inactividadMin: pol.inactividadMin,
      amr,
      dispositivo: disp.nombre,
      tipoDispositivo: disp.tipo,
      ip: IP_LOCAL,
      navegador: this.navegador,
      estado: 'activa',
      clientes: [],
    };
    this.almacen.mutar((e) => {
      e.sesiones.push(s);
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.fallidos = 0;
      x.ultimoIngreso = ahora;
    });
    this.cookie.fijar(s.sid);
    this.bitacora.registrar({ tipo: 'ingreso', actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, dispositivo: disp.nombre, detalle: `Ingreso con ${describirAmr(amr, via)}. Sesión de ${pol.sesionMin / 60} h; se cierra tras ${pol.inactividadMin} min sin actividad.`, resultado: 'ok' });
    return s;
  }

  // =====================================================================
  // Sesión
  // =====================================================================
  tocarActividad(): void {
    const s = this.sesionActual();
    if (!s) return;
    const ahora = this.reloj.ahora();
    if (this.restante(s).ms <= 0) return;
    if (ahora - s.ultimaActividad < 10_000) return;
    this.almacen.mutar((e) => (e.sesiones.find((x) => x.sid === s.sid)!.ultimaActividad = ahora));
  }

  /** Devuelve el motivo si la sesión de este navegador acaba de vencer. */
  revisarVencimiento(): string | null {
    const s = this.sesionActual();
    if (!s) return null;
    const r = this.restante(s);
    if (r.ms > 0) return null;
    const motivo = r.motivo === 'inactividad' ? `Se cerró por inactividad (${s.inactividadMin} min sin actividad)` : 'Llegó a la duración máxima de la sesión';
    this.finalizarSesion(s.sid, 'vencida', motivo, { nombre: 'Sistema', sub: '' });
    return motivo;
  }

  finalizarSesion(sid: string, estado: 'cerrada' | 'anulada' | 'vencida', motivo: string, actor: Actor): void {
    const s = this.sesion(sid);
    if (!s || s.estado !== 'activa') return;
    const id = this.identidad(s.sub);
    const ahora = this.reloj.ahora();
    if (estado === 'anulada' && s.sinSenal) {
      // RQ-AUT-09: la credencial de campo vale sin señal; la anulación surte efecto al reconectar.
      this.almacen.mutar((e) => {
        const x = e.sesiones.find((y) => y.sid === sid)!;
        x.anulacionPendiente = true;
        x.motivoFin = motivo;
      });
      this.bitacora.registrar({ tipo: 'anulacion', actor: actor.nombre, actorSub: actor.sub || undefined, sujeto: id?.nombre, sujetoSub: s.sub, unidad: id?.unidad, dispositivo: s.dispositivo, ip: s.ip, detalle: `Anulación registrada. El dispositivo está sin señal: surtirá efecto en cuanto recupere la conexión. Motivo: ${motivo}.`, resultado: 'ok' });
      return;
    }
    this.almacen.mutar((e) => {
      const x = e.sesiones.find((y) => y.sid === sid)!;
      x.estado = estado;
      x.fin = ahora;
      x.motivoFin = motivo;
      e.codigos = e.codigos.filter((c) => c.sid !== sid);
    });
    const base = { actor: actor.nombre, actorSub: actor.sub || undefined, sujeto: id?.nombre, sujetoSub: s.sub, unidad: id?.unidad, dispositivo: s.dispositivo, ip: s.ip };
    const apps = s.clientes.length ? ` Se avisó a ${s.clientes.length} ${s.clientes.length === 1 ? 'aplicativo' : 'aplicativos'} para que cierren su sesión local.` : '';
    if (estado === 'anulada') this.bitacora.registrar({ ...base, tipo: 'anulacion', detalle: `Sesión anulada. Motivo: ${motivo}.${apps}`, resultado: 'ok' });
    else this.bitacora.registrar({ ...base, tipo: 'salida', detalle: `${estado === 'vencida' ? 'Sesión vencida' : 'Sesión cerrada'}: ${motivo}.${apps}`, resultado: 'ok' });
  }

  simularReconexion(sid: string, actor: Actor): void {
    const s = this.sesion(sid);
    if (!s || !s.anulacionPendiente) return;
    this.almacen.mutar((e) => {
      const x = e.sesiones.find((y) => y.sid === sid)!;
      x.sinSenal = false;
      x.anulacionPendiente = false;
    });
    this.finalizarSesion(sid, 'anulada', `${s.motivoFin ?? 'Anulación'} (aplicada al reconectar)`, actor);
  }

  /** Cierre de sesión global: se cierra la sesión del SSO y se avisa a cada aplicativo. */
  cerrarSesionGlobal(): { clientes: string[]; persona?: string } {
    const s = this.sesionActual();
    if (!s) return { clientes: [] };
    const id = this.identidad(s.sub);
    this.finalizarSesion(s.sid, 'cerrada', 'La persona cerró sesión en todo el SGI-PAE', { nombre: id?.nombre ?? 'Persona', sub: s.sub });
    this.cookie.fijar(null);
    return { clientes: s.clientes, persona: id?.nombre };
  }

  // =====================================================================
  // OpenID Connect: autorización con PKCE, canje y credencial
  // =====================================================================
  async autorizar(p: Record<string, string>): Promise<ResAutorizar> {
    const c = p['client_id'] ? this.cliente(p['client_id']) : undefined;
    if (!c) return { tipo: 'error', titulo: 'Aplicativo desconocido', mensaje: `El aplicativo ${p['client_id'] ?? ''} no está registrado en el ingreso único.`, codigo: 'invalid_client' };
    if (c.estado !== 'activo') return { tipo: 'error', titulo: 'Aplicativo desactivado', mensaje: `${c.nombre} está desactivado en el ingreso único. Consulta con la UTI.`, codigo: 'unauthorized_client' };
    if (!p['redirect_uri'] || !c.uris.includes(p['redirect_uri']))
      return { tipo: 'error', titulo: 'Dirección de retorno no registrada', mensaje: 'La dirección a la que el aplicativo pide volver no está registrada. Por seguridad, no te redirigimos.', codigo: 'invalid_request' };
    const volver = (error: string, descripcion: string): ResAutorizar => ({ tipo: 'redirigir', url: `${p['redirect_uri']}?error=${error}&error_description=${encodeURIComponent(descripcion)}&state=${encodeURIComponent(p['state'] ?? '')}` });
    if (!p['code_challenge'] || p['code_challenge_method'] !== 'S256')
      return { tipo: 'error', titulo: 'Falta el desafío PKCE', mensaje: 'El aplicativo no envió el code_challenge con el método S256. Sin PKCE no se emite el código. (Respuesta 400, mostrada aquí sin redirigir.)', codigo: 'invalid_request' };
    if (p['response_type'] !== 'code') return volver('unsupported_response_type', 'Solo se admite response_type=code.');
    if (!(p['scope'] ?? '').split(' ').includes('openid')) return volver('invalid_scope', 'Falta el alcance openid.');

    this.revisarVencimiento();
    let s = this.sesionActual();
    if (s) {
      const id = this.identidad(s.sub);
      if (!id || id.estado !== 'activa' || id.bloqueada) {
        this.finalizarSesion(s.sid, 'anulada', 'La cuenta ya no está activa', { nombre: 'Sistema', sub: '' });
        s = null;
      } else if (exigeFactor(this.politica(id.tipo)) && !s.amr.includes('otp')) {
        this.finalizarSesion(s.sid, 'cerrada', 'La política ahora exige doble factor', { nombre: 'Sistema', sub: '' });
        return { tipo: 'ingreso', motivo: 'Tu tipo de usuario ahora exige doble factor. Vuelve a ingresar.' };
      }
    }
    if (!s) return p['prompt'] === 'none' ? volver('login_required', 'No hay una sesión abierta.') : { tipo: 'ingreso' };

    const code = tokenAleatorio(32);
    const ahora = this.reloj.ahora();
    const sid = s.sid;
    this.almacen.mutar((e) => {
      e.codigos = e.codigos.filter((x) => x.vence > ahora && !x.usado);
      e.codigos.push({ code, clientId: c.clientId, redirectUri: p['redirect_uri'], challenge: p['code_challenge'], nonce: p['nonce'], sid, sub: s!.sub, vence: ahora + PARAMETROS.codigoAutorizacionSeg * 1000, usado: false });
      const x = e.sesiones.find((y) => y.sid === sid)!;
      if (!x.clientes.includes(c.clientId)) x.clientes.push(c.clientId);
      x.ultimaActividad = ahora;
    });
    const id = this.identidad(s.sub)!;
    this.bitacora.registrar({ tipo: 'acceso_aplicativo', actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, aplicativo: c.nombre, ip: IP_LOCAL, dispositivo: s.dispositivo, detalle: `Entró a ${c.nombre} con su sesión abierta (ingreso único): no se volvió a pedir la contraseña.`, resultado: 'ok' });
    return { tipo: 'redirigir', url: `${p['redirect_uri']}?code=${code}&state=${encodeURIComponent(p['state'] ?? '')}`, code, sid };
  }

  async canjear(p: { grant_type: string; code: string; redirect_uri: string; client_id: string; code_verifier: string }): Promise<ResToken> {
    const error = (e: string, d: string): ResToken => ({ ok: false, status: 400, error: e, error_description: d });
    if (p.grant_type !== 'authorization_code') return error('unsupported_grant_type', 'Solo se admite authorization_code.');
    const rec = this.estado().codigos.find((c) => c.code === p.code);
    const ahora = this.reloj.ahora();
    if (!rec) return error('invalid_grant', 'El código no existe o ya se usó: sirve una sola vez.');
    if (rec.usado) {
      this.bitacora.registrar({ tipo: 'credencial_rechazada', actor: p.client_id, detalle: 'Intento de reutilizar un código de autorización ya canjeado.', resultado: 'denegado' });
      return error('invalid_grant', 'El código ya se usó: sirve una sola vez.');
    }
    this.almacen.mutar((e) => (e.codigos.find((c) => c.code === p.code)!.usado = true));
    if (ahora > rec.vence) return error('invalid_grant', `El código venció (dura ${PARAMETROS.codigoAutorizacionSeg} segundos).`);
    if (rec.clientId !== p.client_id || rec.redirectUri !== p.redirect_uri) return error('invalid_grant', 'El código no corresponde a este aplicativo o a esta dirección de retorno.');
    const calculado = b64url(await sha256(p.code_verifier ?? ''));
    if (calculado !== rec.challenge) {
      this.bitacora.registrar({ tipo: 'credencial_rechazada', actor: p.client_id, sujetoSub: rec.sub, detalle: 'Canje rechazado: el code_verifier no corresponde al code_challenge (PKCE).', resultado: 'denegado' });
      return error('invalid_grant', 'El code_verifier no corresponde al code_challenge (PKCE).');
    }
    const s = this.sesion(rec.sid);
    const id = this.identidad(rec.sub);
    if (!s || !id || !this.sesionVigente(s.sid)) return error('invalid_grant', 'La sesión del ingreso único ya no está activa.');
    const t = await this.emitirTokens(id, s, p.client_id, rec.nonce);
    const c = this.cliente(p.client_id);
    this.bitacora.registrar({ tipo: 'credencial_emitida', actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, aplicativo: c?.nombre, ip: IP_LOCAL, detalle: `Credencial emitida para ${c?.nombre ?? p.client_id}. Vence ${fechaHora(t.exp * 1000)}. Firmada con la clave ${t.kid}.`, resultado: 'ok' });
    return { ok: true, id_token: t.id_token, access_token: t.access_token, token_type: 'Bearer', expires_in: t.exp - Math.floor(ahora / 1000), scope: 'openid profile' };
  }

  private async emitirTokens(id: Identidad, s: Sesion, clientId: string, nonce?: string) {
    const clave = this.claveActiva();
    const iat = Math.floor(this.reloj.ahora() / 1000);
    const exp = Math.floor(s.venceMax / 1000);
    const comun = { iss: EMISOR, sub: id.sub, iat, exp, auth_time: Math.floor(s.inicio / 1000), sid: s.sid, amr: s.amr, tipo_usuario: id.tipo };
    const id_token = await firmarJwt({ ...comun, aud: clientId, azp: clientId, name: id.nombre, ...(nonce ? { nonce } : {}) }, clave.kid, clave.privada!);
    const access_token = await firmarJwt({ ...comun, aud: [AUDIENCIA_API], client_id: clientId, scope: 'openid profile', jti: uuid() }, clave.kid, clave.privada!);
    return { id_token, access_token, exp, kid: clave.kid };
  }

  // =====================================================================
  // Conexiones entre sistemas (credencial de cliente, sin persona)
  // =====================================================================
  conexion(id: string): CuentaServicio | undefined {
    return this.estado().cuentas.find((c) => c.id === id);
  }

  /** Nombre del aplicativo que usa la conexión (la propia consola también puede usar una). */
  nombreApp(clientId: string): string {
    return clientId === APP_CONSOLA.clientId ? APP_CONSOLA.nombre : (this.cliente(clientId)?.nombre ?? clientId);
  }

  /** Cómo está la conexión ahora y, si falla, por qué y qué la arregla. */
  estadoConexion(c: CuentaServicio): EstadoConexion {
    const app = this.cliente(c.aplicativo);
    const destino = c.destino ?? c.nombre;
    if (c.estado !== 'activa') return { id: 'desactivada', t: 'Desactivada', detalle: `${this.nombreApp(c.aplicativo)} no se conecta a ${destino} hasta que la actives.` };
    if (app?.estado === 'inactivo') return { id: 'falla', t: 'Falla', detalle: `${app.nombre} está de baja. Actívalo para que la conexión funcione.` };
    const dias = Math.floor((this.reloj.ahora() - c.ultimaRotacion) / DIA) - c.rotarDias;
    if (dias >= 0) return { id: 'falla', t: 'Falla', detalle: `${destino} ya no acepta la clave: venció ${dias === 0 ? 'hoy' : dias === 1 ? 'hace 1 día' : `hace ${dias} días`}.`, arreglo: 'clave' };
    if (c.prueba && !c.prueba.ok) return { id: 'falla', t: 'Falla', detalle: c.prueba.detalle, arreglo: 'clave' };
    if (!c.prueba) return { id: 'sin_probar', t: 'Sin probar', detalle: 'Pruébala para saber si responde.' };
    if (dias >= -15) return { id: 'por_vencer', t: 'Por vencer', detalle: `La clave vence ${dias === -1 ? 'mañana' : `en ${-dias} días`}.`, arreglo: 'clave' };
    return { id: 'ok', t: 'Funciona', detalle: '' };
  }

  /** Pide una credencial como lo haría el sistema y guarda el resultado. */
  async probarConexion(id: string, actor: Actor): Promise<{ ok: boolean; detalle: string }> {
    const c = this.conexion(id);
    if (!c) return { ok: false, detalle: 'La conexión ya no existe.' };
    const e = this.estadoConexion({ ...c, prueba: undefined });
    let r: { ok: boolean; detalle: string };
    if (e.id === 'desactivada' || e.id === 'falla') r = { ok: false, detalle: e.detalle };
    else {
      const secreto = this.boveda.valor()[c.id];
      if (!secreto || (await this.huella(secreto)) !== c.huella) r = { ok: false, detalle: 'La clave guardada no es la que se registró. Cámbiala.' };
      else {
        const clave = this.claveActiva();
        const iat = Math.floor(this.reloj.ahora() / 1000);
        await firmarJwt({ iss: EMISOR, sub: c.id, aud: [AUDIENCIA_API], client_id: c.id, scope: c.alcance.join(' '), token_use: 'servicio', iat, exp: iat + 3600, jti: uuid() }, clave.kid, clave.privada!);
        r = { ok: true, detalle: 'Respondió bien.' };
      }
    }
    if (c.estado === 'activa') this.almacen.mutar((x) => (x.cuentas.find((y) => y.id === id)!.prueba = { t: this.reloj.ahora(), ...r }));
    this.bitacora.registrar({ tipo: 'cuenta_servicio', actor: actor.nombre, actorSub: actor.sub, sujeto: `${c.id} · ${c.nombre}`, aplicativo: c.aplicativo, detalle: r.ok ? `Probó la conexión con ${c.destino ?? c.nombre}: respondió bien.` : `Probó la conexión con ${c.destino ?? c.nombre} y falló. ${r.detalle}`, resultado: r.ok ? 'ok' : 'fallido' });
    return r;
  }

  /** La conexión que trae los datos de una persona por su DNI, si hay una. */
  conexionPersonas(): CuentaServicio | undefined {
    const l = this.estado().cuentas.filter((c) => c.aplicativo === APP_CONSOLA.clientId && (c.consulta === 'personas' || /reniec/i.test(c.destino ?? '')));
    return l.find((c) => c.estado === 'activa') ?? l[0];
  }

  /** Pregunta a RENIEC, por la conexión configurada, los datos de un DNI. */
  async consultarPersona(dni: string, actor: Actor): Promise<RespuestaPersona> {
    const c = this.conexionPersonas();
    const e = c && this.estadoConexion(c);
    if (!c || !e || e.id === 'desactivada') return { ok: false, motivo: 'sin_conexion' };
    await new Promise((r) => setTimeout(r, 700));
    const secreto = this.boveda.valor()[c.id];
    const responde = e.id !== 'falla' && !!secreto && (await this.huella(secreto)) === c.huella;
    const datos = responde ? reniecDemo(dni) : null;
    const doc = `${dni.slice(0, 2)}••••${dni.slice(-2)}`;
    this.bitacora.registrar({ tipo: 'cuenta_servicio', actor: actor.nombre, actorSub: actor.sub, sujeto: `${c.id} · ${c.nombre}`, aplicativo: c.aplicativo, detalle: `Consultó el DNI ${doc} para registrar un usuario: ${!responde ? 'no respondió' : datos ? 'trajo los datos' : 'no figura'}.`, resultado: responde ? 'ok' : 'fallido' });
    return datos ? { ok: true, datos } : { ok: false, motivo: responde ? 'no_figura' : 'falla' };
  }

  // =====================================================================
  // Contraseña: recuperación y cambio
  // =====================================================================
  reglasClave(clave: string, id?: Identidad): { ok: boolean; texto: string }[] {
    const comunes = ['contraseña', 'password', '123456789012', 'qwertyuiopas', 'pae2026pae2026', 'sgipae2026!!'];
    return [
      { ok: clave.length >= PARAMETROS.claveMinima, texto: `Al menos ${PARAMETROS.claveMinima} caracteres` },
      { ok: /[a-záéíóúñ]/i.test(clave) && /\d/.test(clave), texto: 'Letras y números' },
      { ok: !id || !clave.toLowerCase().includes(id.usuario.split('.')[0]), texto: 'No contiene tu nombre de usuario' },
      ...(id?.numeroDocumento ? [{ ok: !clave.toUpperCase().includes(id.numeroDocumento), texto: 'No contiene tu número de documento' }] : []),
      { ok: !comunes.includes(clave.toLowerCase()), texto: 'No es una contraseña conocida' },
    ];
  }

  async solicitarRecuperacion(identificador: string): Promise<void> {
    const id = this.porUsuario(identificador);
    if (!id || id.estado !== 'activa') {
      this.bitacora.registrar({ tipo: 'recuperacion', actor: '(sin sesión)', ip: IP_LOCAL, detalle: `Pedido de recuperación para un identificador no habilitado (${enmascarar(identificador.trim())}). No se envió nada.`, resultado: 'fallido' });
      return;
    }
    const pol = this.politica(id.tipo);
    if (pol.metodoIngreso === 'directorio' && id.idDirectorio && !esExterno(id.tipo)) {
      this.buzon.enviar({ para: id.correo, asunto: 'Recuperación de acceso al SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nIngresas con tu cuenta de red. Su contraseña la gestiona la mesa de ayuda de la UTI: el SGI-PAE no la guarda ni la puede cambiar.` });
      this.bitacora.registrar({ tipo: 'recuperacion', actor: '(sin sesión)', sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, detalle: 'Ingresa por directorio: se le indicó acudir a la mesa de ayuda.', resultado: 'ok' });
      return;
    }
    const token = tokenAleatorio(32);
    const hash = hex(await sha256(token));
    this.almacen.mutar((e) => e.enlaces.push({ hash, sub: id.sub, tipo: 'recuperar', vence: this.reloj.ahora() + PARAMETROS.enlaceRecuperarMin * MIN, usado: false, origen: 'persona' }));
    this.buzon.enviar({ para: id.correo, asunto: 'Recupera tu acceso al SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nPara crear una contraseña nueva, abre el enlace. Vence en ${PARAMETROS.enlaceRecuperarMin} minutos y sirve una sola vez.\n\nAl ingresar se te pedirá igual tu segundo factor. Si tu cuenta está bloqueada, el desbloqueo lo hace el oficial de seguridad.`, enlace: `/sso/restablecer?t=${token}` });
    this.bitacora.registrar({ tipo: 'recuperacion', actor: '(sin sesión)', sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, detalle: `Enlace de recuperación enviado a ${enmascararCorreo(id.correo)} (vence en ${PARAMETROS.enlaceRecuperarMin} min).`, resultado: 'ok' });
  }

  async revisarEnlace(token: string): Promise<{ ok: boolean; tipo?: 'recuperar' | 'activar'; persona?: Identidad }> {
    const hash = hex(await sha256(token));
    const e = this.estado().enlaces.find((x) => x.hash === hash);
    if (!e || e.usado || this.reloj.ahora() > e.vence) return { ok: false };
    return { ok: true, tipo: e.tipo, persona: this.identidad(e.sub) };
  }

  async restablecer(token: string, nueva: string): Promise<{ ok: boolean; mensaje: string }> {
    const hash = hex(await sha256(token));
    const enlace = this.estado().enlaces.find((x) => x.hash === hash);
    if (!enlace || enlace.usado || this.reloj.ahora() > enlace.vence) return { ok: false, mensaje: 'El enlace no es válido o ya venció. Pide uno nuevo.' };
    const id = this.identidad(enlace.sub)!;
    if (this.reglasClave(nueva, id).some((r) => !r.ok)) return { ok: false, mensaje: 'La contraseña no cumple las reglas.' };
    const claveHash = await hashClave(nueva);
    this.almacen.mutar((e) => {
      e.enlaces.find((x) => x.hash === hash)!.usado = true;
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.claveHash = claveHash;
      x.claveCambiada = this.reloj.ahora();
      x.debeCambiarClave = undefined;
      x.claveTemporalVence = undefined;
      // Los intentos fallidos con la contraseña anterior ya no cuentan. Si está bloqueada, sigue así: la desbloquea el oficial.
      if (!x.bloqueada) x.fallidos = 0;
    });
    for (const s of this.estado().sesiones.filter((x) => x.sub === id.sub && x.estado === 'activa')) this.finalizarSesion(s.sid, 'anulada', 'Cambio de contraseña', { nombre: 'Sistema', sub: '' });
    const activar = enlace.tipo === 'activar';
    if (id.bloqueada) {
      this.bitacora.registrar({ tipo: 'cambio_clave', actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, detalle: 'Creó una contraseña nueva con el enlace. Su cuenta sigue bloqueada hasta que el oficial la desbloquee.', resultado: 'ok' });
      this.buzon.enviar({ para: id.correo, asunto: 'Guardaste tu contraseña nueva del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nTu contraseña nueva quedó guardada, pero tu cuenta sigue bloqueada. Pide el desbloqueo al oficial de seguridad: ya no necesitas otra contraseña.` });
      return { ok: true, mensaje: 'Tu contraseña nueva quedó guardada, pero tu cuenta sigue bloqueada. Pide el desbloqueo al oficial de seguridad: no necesitas otra contraseña.' };
    }
    this.bitacora.registrar({ tipo: 'cambio_clave', actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, detalle: activar ? 'Activó su cuenta y creó su contraseña.' : 'Creó una contraseña nueva con el enlace de recuperación. Sus sesiones abiertas se anularon.', resultado: 'ok' });
    this.buzon.enviar({ para: id.correo, asunto: activar ? 'Tu cuenta del SGI-PAE está activa' : 'Cambiaste tu contraseña del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\n${activar ? 'Tu cuenta quedó activa.' : 'Tu contraseña se cambió.'} Si no fuiste tú, avisa al oficial de seguridad.` });
    return { ok: true, mensaje: activar ? 'Tu cuenta está activa. Ya puedes ingresar.' : 'Listo. Ya puedes ingresar con tu contraseña nueva.' };
  }

  async cambiarClave(actual: string, nueva: string): Promise<{ ok: boolean; mensaje: string }> {
    const s = this.sesionActual();
    const id = this.personaActual();
    if (!s || !id) return { ok: false, mensaje: 'Tu sesión ya no está activa.' };
    const pol = this.politica(id.tipo);
    if (pol.metodoIngreso === 'directorio' && id.idDirectorio) return { ok: false, mensaje: 'Ingresas con tu cuenta de red: la contraseña se cambia con la mesa de ayuda.' };
    if (!id.claveHash || !(await verificarClave(actual, id.claveHash))) {
      const r = this.registrarFallo(id, 'Contraseña actual incorrecta al intentar cambiarla');
      if (r.bloqueada) {
        this.finalizarSesion(s.sid, 'anulada', 'Cuenta bloqueada por intentos fallidos', { nombre: 'Sistema', sub: '' });
        return { ok: false, mensaje: 'Tu cuenta se bloqueó por seguridad.' };
      }
      return { ok: false, mensaje: `La contraseña actual no es correcta. Te quedan ${r.restantes} intentos.` };
    }
    if (actual === nueva) return { ok: false, mensaje: 'La contraseña nueva debe ser distinta de la actual.' };
    if (this.reglasClave(nueva, id).some((r) => !r.ok)) return { ok: false, mensaje: 'La contraseña nueva no cumple las reglas.' };
    const claveHash = await hashClave(nueva);
    this.almacen.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.claveHash = claveHash;
      x.claveCambiada = this.reloj.ahora();
      x.fallidos = 0;
      x.debeCambiarClave = undefined;
      x.claveTemporalVence = undefined;
    });
    const otras = this.estado().sesiones.filter((x) => x.sub === id.sub && x.estado === 'activa' && x.sid !== s.sid);
    for (const o of otras) this.finalizarSesion(o.sid, 'anulada', 'Cambio de contraseña', { nombre: id.nombre, sub: id.sub });
    this.bitacora.registrar({ tipo: 'cambio_clave', actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, dispositivo: s.dispositivo, detalle: `Cambió su contraseña. ${otras.length ? `Se anularon ${otras.length} sesiones en otros dispositivos.` : 'No tenía otras sesiones abiertas.'}`, resultado: 'ok' });
    this.buzon.enviar({ para: id.correo, asunto: 'Cambiaste tu contraseña del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nTu contraseña se cambió desde ${s.dispositivo}. Si no fuiste tú, avisa al oficial de seguridad.` });
    return { ok: true, mensaje: 'Tu contraseña se cambió.' };
  }

  /** Primer ingreso con contraseña temporal: crea la suya y recién entonces entra. */
  async cambiarClaveInicial(txId: string, nueva: string): Promise<{ ok: true; destino: string } | { ok: false; mensaje: string; reiniciar?: boolean }> {
    const tx = this.tx(txId);
    const ahora = this.reloj.ahora();
    if (!tx || !tx.cambiarClave || tx.vence < ahora) return { ok: false, mensaje: 'Pasó mucho tiempo. Vuelve a ingresar.', reiniciar: true };
    const id = this.identidad(tx.sub);
    if (!id || id.estado !== 'activa' || id.bloqueada) return { ok: false, mensaje: 'Tu cuenta no está disponible. Vuelve a ingresar.', reiniciar: true };
    if (this.reglasClave(nueva, id).some((r) => !r.ok)) return { ok: false, mensaje: 'La contraseña nueva no cumple las reglas.' };
    if (id.claveHash && (await verificarClave(nueva, id.claveHash))) return { ok: false, mensaje: 'Debe ser distinta de tu contraseña temporal.' };
    const claveHash = await hashClave(nueva);
    this.almacen.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.claveHash = claveHash;
      x.claveCambiada = ahora;
      x.debeCambiarClave = undefined;
      x.claveTemporalVence = undefined;
      x.fallidos = 0;
      e.txs = e.txs.filter((t) => t.id !== txId);
    });
    pestana.borrar('tx');
    this.bitacora.registrar({ tipo: 'cambio_clave', actor: id.nombre, actorSub: id.sub, sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, dispositivo: dispositivoActual().nombre, detalle: 'Cambió su contraseña temporal en su primer ingreso, como pide la política.', resultado: 'ok' });
    this.buzon.enviar({ para: id.correo, asunto: 'Creaste tu contraseña del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nTu contraseña temporal ya no sirve: desde ahora ingresas con la que acabas de crear. Si no fuiste tú, avisa al oficial de seguridad.` });
    const r = this.completar(this.identidad(id.sub)!, tx.amr ?? ['pwd'], tx.via, tx.continuar);
    return { ok: true, destino: r.tipo === 'listo' ? r.destino : RUTA_SISTEMAS };
  }

  // =====================================================================
  // API de administración (solo la llama el seg-api, que ya comprobó el permiso)
  // =====================================================================
  private registrarAdmin(tipo: Parameters<Bitacora['registrar']>[0]['tipo'], actor: Actor, detalle: string, extra: Partial<Parameters<Bitacora['registrar']>[0]> = {}): void {
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    this.bitacora.registrar({ tipo, actor: actor.nombre + como, actorSub: actor.sub, ip: IP_LOCAL, detalle, resultado: 'ok', ...extra });
  }

  private sujeto(id: Identidad) {
    return { sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad };
  }

  async altaIdentidad(d: { persona: DatosPersona; modalidad?: string; usuario: string; correo: string; correoPersonal?: string; foto?: string; tipo: TipoUsuarioId; unidad: string; cargo: string }, actor: Actor, pendiente = false): Promise<{ ok: true; identidad: Identidad } | { ok: false; mensaje: string }> {
    const usuario = d.usuario.trim().toLowerCase();
    const correo = d.correo.trim().toLowerCase();
    // Se revisa otra vez aquí aunque la pantalla ya lo haya hecho: el botón se puede encender a mano.
    const problema = problemaPersona(d.persona, this.reloj.ahora(), (t, n) => this.porDocumento(t, n));
    if (problema) return { ok: false, mensaje: problema };
    const persona = camposPersona(d.persona);
    if (!/^[a-z0-9._-]{3,}$/.test(usuario)) return { ok: false, mensaje: 'El usuario solo admite letras, números, punto y guion.' };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return { ok: false, mensaje: 'El correo no tiene un formato válido.' };
    if (!d.unidad) return { ok: false, mensaje: 'Falta la unidad.' };
    if (!this.tiposActivos().some((t) => t.id === d.tipo)) return { ok: false, mensaje: 'Ese tipo de usuario no existe o está desactivado.' };
    if (this.estado().identidades.some((i) => i.usuario === usuario || i.correo.toLowerCase() === usuario)) return { ok: false, mensaje: 'Ese nombre de usuario ya está en uso.' };
    if (this.duenoCorreo(correo)) return { ok: false, mensaje: 'Ya existe un usuario con ese correo.' };
    const correoPersonal = d.correoPersonal?.trim().toLowerCase() || undefined;
    const errPersonal = errorCorreoPersonal(correoPersonal ?? '', correo, correoPersonal ? this.duenoCorreo(correoPersonal) : undefined);
    if (errPersonal) return { ok: false, mensaje: `Correo personal: ${errPersonal}` };
    if (errorFoto(d.foto)) return { ok: false, mensaje: errorFoto(d.foto) };
    const ahora = this.reloj.ahora();
    const numero = Math.max(...this.estado().identidades.map((i) => Number(i.codigo.slice(1)) || 0)) + 1;
    const id: Identidad = {
      sub: uuid(),
      codigo: `u${numero}`,
      usuario,
      ...persona,
      nombre: persona.nombre!,
      modalidad: d.modalidad || undefined,
      correo,
      correoPersonal,
      foto: d.foto || undefined,
      tipo: d.tipo,
      unidad: d.unidad,
      cargo: d.cargo.trim().replace(/\s+/g, ' '),
      estado: pendiente ? 'pendiente' : 'activa',
      bloqueada: false,
      fallidos: 0,
      factor: null,
      exigeAutenticador: false,
      idDirectorio: esExterno(d.tipo) ? undefined : `ad-${uuid().slice(-8)}`,
      creado: ahora,
      creadoPor: actor.nombre,
      solicitadoPor: pendiente ? actor.sub : undefined,
    };
    this.almacen.mutar((e) => e.identidades.push(id));
    if (pendiente) {
      this.registrarAdmin('alta', actor, `Pidió el alta de ${id.nombre} (${nombreTipo(d.tipo)}, ${d.unidad}). Queda por aprobar: la cuenta no puede ingresar todavía.`, { ...this.sujeto(id), despues: 'por aprobar' });
      return { ok: true, identidad: id };
    }
    await this.enviarBienvenida(id);
    this.registrarAdmin('alta', actor, `Alta de ${id.nombre} (${nombreTipo(d.tipo)}, ${d.unidad}). Se envió el aviso de activación a ${enmascararCorreo(correo)}.`, this.sujeto(id));
    return { ok: true, identidad: id };
  }

  /** Su número de documento como contraseña temporal: vence pronto y obliga a cambiarla al primer ingreso. */
  private async claveTemporal(id: Identidad): Promise<number> {
    const claveHash = await hashClave(id.numeroDocumento!);
    const vence = this.reloj.ahora() + PARAMETROS.claveTemporalHoras * 60 * MIN;
    this.almacen.mutar((e) => {
      for (const x of e.enlaces) if (x.sub === id.sub && !x.usado) x.usado = true;
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.claveHash = claveHash;
      x.debeCambiarClave = true;
      x.claveTemporalVence = vence;
    });
    return vence;
  }

  private async enviarBienvenida(id: Identidad): Promise<void> {
    const ahora = this.reloj.ahora();
    const correo = id.correo;
    const d = id;
    const pol = this.politica(d.tipo);
    if (pol.metodoIngreso === 'directorio' && id.idDirectorio) {
      this.buzon.enviar({ para: correo, asunto: 'Bienvenida al SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nYa tienes acceso al SGI-PAE. Ingresa con tu usuario y contraseña de red.` });
    } else if (this.modoClave(id) === 'documento') {
      await this.claveTemporal(id);
      this.buzon.enviar({ para: correo, asunto: 'Tu cuenta del SGI-PAE está lista', cuerpo: `Hola, ${id.nombre}.\n\nSe creó tu cuenta del SGI-PAE (${nombreTipo(d.tipo)}). Ingresa con tu usuario ${id.usuario} y, como primera contraseña, tu número de documento. Al ingresar te pediremos cambiarla.\n\nEsa contraseña temporal vence en ${PARAMETROS.claveTemporalHoras} horas. Nadie del equipo te pedirá tu contraseña.` });
    } else {
      const token = tokenAleatorio(32);
      const hash = hex(await sha256(token));
      this.almacen.mutar((e) => {
        // Un enlace nuevo deja sin efecto los anteriores que no se usaron.
        for (const x of e.enlaces) if (x.sub === id.sub && !x.usado) x.usado = true;
        e.enlaces.push({ hash, sub: id.sub, tipo: 'activar', vence: ahora + PARAMETROS.enlaceActivarHoras * 60 * MIN, usado: false });
      });
      this.buzon.enviar({ para: correo, asunto: 'Activa tu cuenta del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nSe creó tu cuenta del SGI-PAE (${nombreTipo(d.tipo)}). Para activarla, crea tu contraseña con el enlace. Vence en ${PARAMETROS.enlaceActivarHoras} horas y sirve una sola vez.`, enlace: `/sso/restablecer?t=${token}` });
    }
  }

  async aprobarAlta(sub: string, actor: Actor): Promise<void> {
    const id = this.cambiarEstado(sub, (x) => (x.estado = 'activa'));
    await this.enviarBienvenida(id);
    this.registrarAdmin('alta', actor, `Aprobó el alta de ${id.nombre}. Se envió el aviso de activación a ${enmascararCorreo(id.correo)}.`, { ...this.sujeto(id), antes: 'por aprobar', despues: 'activa' });
    if (id.solicitadoPor) this.notificaciones.avisar(id.solicitadoPor, 'Alta aprobada', `${actor.nombre} aprobó la cuenta de ${id.nombre}.`, 'ok');
  }

  rechazarAlta(sub: string, motivo: string, actor: Actor): void {
    const id = this.cambiarEstado(sub, (x) => {
      x.estado = 'baja';
      x.rechazada = true;
    });
    this.registrarAdmin('baja', actor, `Rechazó el alta de ${id.nombre}. Motivo: ${motivo}.`, { ...this.sujeto(id), antes: 'por aprobar', despues: 'rechazada' });
    if (id.solicitadoPor) this.notificaciones.avisar(id.solicitadoPor, 'Alta rechazada', `${actor.nombre} rechazó la cuenta de ${id.nombre}. Motivo: ${motivo}.`, 'aviso');
  }

  private cambiarEstado(sub: string, cambio: (x: Identidad) => void): Identidad {
    this.almacen.mutar((e) => cambio(e.identidades.find((i) => i.sub === sub)!));
    return this.identidad(sub)!;
  }

  private anularTodas(sub: string, motivo: string, actor: Actor): number {
    const activas = this.estado().sesiones.filter((s) => s.sub === sub && s.estado === 'activa');
    for (const s of activas) this.finalizarSesion(s.sid, 'anulada', motivo, actor);
    return activas.length;
  }

  suspender(sub: string, motivo: string, actor: Actor): void {
    const id = this.cambiarEstado(sub, (x) => (x.estado = 'suspendida'));
    const n = this.anularTodas(sub, `Cuenta suspendida: ${motivo}`, actor);
    this.registrarAdmin('suspension', actor, `Suspendida. Motivo: ${motivo}.${sesionesAnuladas(n)}`, { ...this.sujeto(id), antes: 'activa', despues: 'suspendida' });
  }

  reactivar(sub: string, motivo: string, actor: Actor): void {
    const antes = this.identidad(sub)!.estado;
    const id = this.cambiarEstado(sub, (x) => (x.estado = 'activa'));
    this.registrarAdmin('reactivacion', actor, antes === 'baja' ? `Volvió a tener cuenta: se reactivó la misma, con su usuario y su historial, sin accesos. Motivo: ${motivo}.` : `Reactivada. Motivo: ${motivo}.`, { ...this.sujeto(id), antes, despues: 'activa' });
    this.buzon.enviar({ para: id.correo, asunto: 'Tu cuenta del SGI-PAE se reactivó', cuerpo: `Hola, ${id.nombre}.\n\nTu cuenta volvió a estar activa.` });
  }

  baja(sub: string, motivo: string, actor: Actor): void {
    const antes = this.identidad(sub)!.estado;
    const id = this.cambiarEstado(sub, (x) => (x.estado = 'baja'));
    const n = this.anularTodas(sub, `Baja de la cuenta: ${motivo}`, actor);
    this.registrarAdmin('baja', actor, `Baja lógica: la cuenta deja de ingresar y se conserva su historial. Motivo: ${motivo}.${sesionesAnuladas(n)}`, { ...this.sujeto(id), antes, despues: 'baja' });
  }

  desbloquear(sub: string, motivo: string, actor: Actor): void {
    const id = this.cambiarEstado(sub, (x) => {
      x.bloqueada = false;
      x.fallidos = 0;
      x.bloqueadaEn = undefined;
    });
    this.registrarAdmin('desbloqueo', actor, `Cuenta desbloqueada. Motivo: ${motivo}.`, { ...this.sujeto(id), antes: 'bloqueada', despues: 'desbloqueada' });
    this.buzon.enviar({ para: id.correo, asunto: 'Tu cuenta del SGI-PAE se desbloqueó', cuerpo: `Hola, ${id.nombre}.\n\nEl oficial de seguridad desbloqueó tu cuenta. Ya puedes ingresar.` });
    this.notificaciones.avisar(id.sub, 'Tu cuenta se desbloqueó', `Motivo registrado: ${motivo}.`, 'ok');
  }

  /** Corrige los datos de la persona y su correo. El usuario no cambia. */
  editarPersona(sub: string, d: { persona: DatosPersona; correo: string; correoPersonal?: string; foto?: string; modalidad?: string }, motivo: string, actor: Actor): string[] {
    const id = this.identidad(sub);
    if (!id) throw new Error('La cuenta ya no existe.');
    const problema = problemaPersona(d.persona, this.reloj.ahora(), (t, n) => {
      const x = this.porDocumento(t, n);
      return x && x.sub !== sub ? x : undefined;
    });
    if (problema) throw new Error(problema);
    const correo = d.correo.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) throw new Error('El correo no tiene un formato válido.');
    if (this.duenoCorreo(correo, sub)) throw new Error('Ese correo ya lo usa otra persona.');
    const correoPersonal = d.correoPersonal?.trim().toLowerCase() || undefined;
    const errPersonal = errorCorreoPersonal(correoPersonal ?? '', correo, correoPersonal ? this.duenoCorreo(correoPersonal, sub) : undefined);
    if (errPersonal) throw new Error(`Correo personal: ${errPersonal}`);
    if (errorFoto(d.foto)) throw new Error(errorFoto(d.foto));
    const foto = d.foto || undefined;
    const cambios = cambiosPersona(id, d.persona, correo, d.modalidad, { correoPersonal, foto });
    if (!cambios.length) throw new Error('No cambiaste ningún dato.');
    const antes = id.correo;
    this.almacen.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === sub)!;
      Object.assign(x, { apellidoMaterno: undefined, nacimiento: undefined, celular: undefined, grado: undefined }, camposPersona(d.persona), { correo, correoPersonal, foto, modalidad: d.modalidad || undefined });
    });
    this.registrarAdmin('datos_persona', actor, `Corrigió ${cambios.join(', ')}. Motivo: ${motivo}.`, this.sujeto(this.identidad(sub)!));
    if (antes !== correo) {
      // Se avisa también al correo anterior: si no fue un pedido suyo, lo sabrá.
      this.buzon.enviar({ para: antes, asunto: 'Cambió el correo de tu cuenta del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nEl correo de tu cuenta se cambió a ${enmascararCorreo(correo)}. Si no lo pediste, avisa al oficial de seguridad.` });
      this.buzon.enviar({ para: correo, asunto: 'Este es ahora el correo de tu cuenta del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nDesde ahora los avisos y los enlaces para crear tu contraseña llegan a este correo.` });
    }
    return cambios;
  }

  /**
   * Cambia el tipo de usuario, la unidad o el cargo. Solo lo llama el seg-api, que ya revisó el permiso
   * y ajusta los accesos. Si cambia el tipo rige otra política: se cierran sus sesiones abiertas.
   */
  moverCuenta(sub: string, d: CuentaPersona, motivo: string, actor: Actor): { cambios: CambioCuenta[]; sesiones: number } {
    const id = this.identidad(sub);
    if (!id) throw new Error('La cuenta ya no existe.');
    if (id.estado === 'baja') throw new Error('La cuenta está dada de baja.');
    if (d.tipo !== id.tipo && !this.tiposActivos().some((t) => t.id === d.tipo)) throw new Error('Ese tipo de usuario no existe o está desactivado.');
    const unidad = d.unidad.trim();
    if (!unidad) throw new Error('Elige la unidad.');
    const nueva: CuentaPersona = { tipo: d.tipo, unidad, cargo: d.cargo.trim() };
    const cambios = cambiosCuenta(id, nueva);
    if (!cambios.length) return { cambios, sesiones: 0 };
    this.almacen.mutar((e) => Object.assign(e.identidades.find((i) => i.sub === sub)!, nueva));
    const n = id.tipo !== nueva.tipo ? this.anularTodas(sub, `Cambió su tipo de usuario a ${nombreTipo(nueva.tipo)}`, actor) : 0;
    this.registrarAdmin('datos_persona', actor, `Cambió ${cambios.map((c) => `${c.campo} de ${c.antes || 'sin dato'} a ${c.despues || 'sin dato'}`).join(', ')}. Motivo: ${motivo.trim().replace(/\.+$/, '')}.${n ? ` Se anularon ${n} sesiones porque rige otra política.` : ''}`, {
      ...this.sujeto(this.identidad(sub)!),
      antes: cambios.map((c) => c.antes || '—').join(' · '),
      despues: cambios.map((c) => c.despues || '—').join(' · '),
    });
    return { cambios, sesiones: n };
  }

  /**
   * El administrador nunca ve ni escribe la contraseña: la actual deja de servir y a la persona
   * le llega un enlace de un solo uso para crear la suya.
   */
  async reiniciarClave(sub: string, motivo: string, actor: Actor, desbloquear: boolean): Promise<void> {
    const id = this.identidad(sub);
    if (!id || id.estado !== 'activa') throw new Error('Solo se reinicia la contraseña de una cuenta activa.');
    if (this.viaIngreso(id) === 'directorio') throw new Error('Ingresa con su cuenta de red: esa contraseña la cambia la mesa de ayuda de la UTI.');
    const documento = this.modoClave(id) === 'documento';
    const token = tokenAleatorio(32);
    const hash = hex(await sha256(token));
    const ahora = this.reloj.ahora();
    const estabaBloqueada = id.bloqueada;
    if (documento) await this.claveTemporal(id);
    this.almacen.mutar((e) => {
      for (const x of e.enlaces) if (x.sub === sub && !x.usado) x.usado = true;
      if (!documento) e.enlaces.push({ hash, sub, tipo: 'recuperar', vence: ahora + PARAMETROS.enlaceActivarHoras * 60 * MIN, usado: false, origen: 'admin' });
      const x = e.identidades.find((i) => i.sub === sub)!;
      if (!documento) {
        x.claveHash = undefined;
        x.debeCambiarClave = undefined;
        x.claveTemporalVence = undefined;
      }
      if (desbloquear && x.bloqueada) {
        x.bloqueada = false;
        x.bloqueadaEn = undefined;
      }
      if (!x.bloqueada) x.fallidos = 0;
    });
    const n = this.anularTodas(sub, `Contraseña reiniciada: ${motivo}`, actor);
    const como = documento ? `volvió a ser su número de documento, como contraseña temporal que debe cambiar al ingresar (vence en ${PARAMETROS.claveTemporalHoras} h)` : `se envió un enlace de un solo uso a ${enmascararCorreo(id.correo)} (vence en ${PARAMETROS.enlaceActivarHoras} h)`;
    this.registrarAdmin('reinicio_clave', actor, `Reinició la contraseña: la anterior dejó de servir y ${como}. Motivo: ${motivo}.${sesionesAnuladas(n)}`, this.sujeto(id));
    if (desbloquear && estabaBloqueada) this.registrarAdmin('desbloqueo', actor, `Cuenta desbloqueada al reiniciar la contraseña. Motivo: ${motivo}.`, { ...this.sujeto(id), antes: 'bloqueada', despues: 'desbloqueada' });
    if (documento) {
      this.buzon.enviar({ para: id.correo, asunto: 'Se reinició tu contraseña del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nSe reinició tu contraseña a tu pedido. Ingresa con tu número de documento como contraseña temporal: al ingresar te pediremos crear una nueva. Vence en ${PARAMETROS.claveTemporalHoras} horas.\n\nSi no lo pediste, avisa al oficial de seguridad.` });
      this.notificaciones.avisar(sub, 'Se reinició tu contraseña', 'Ingresa con tu número de documento y crea una nueva.', 'aviso');
      return;
    }
    this.buzon.enviar({ para: id.correo, asunto: 'Crea tu contraseña nueva del SGI-PAE', cuerpo: `Hola, ${id.nombre}.\n\nSe reinició tu contraseña a tu pedido. La anterior ya no sirve. Crea la nueva con el enlace: vence en ${PARAMETROS.enlaceActivarHoras} horas y sirve una sola vez.\n\nNadie del equipo conoce tu contraseña ni te la pedirá. Si no lo pediste, avisa al oficial de seguridad.`, enlace: `/sso/restablecer?t=${token}` });
    this.notificaciones.avisar(sub, 'Se reinició tu contraseña', 'Revisa tu correo: llegó el enlace para crear la nueva.', 'aviso');
  }

  /** Para quien no activó su cuenta a tiempo: un enlace nuevo deja sin efecto el anterior. */
  async reenviarActivacion(sub: string, actor: Actor): Promise<void> {
    const id = this.identidad(sub);
    if (!id || id.estado !== 'activa' || id.claveHash || this.viaIngreso(id) === 'directorio') throw new Error('Esta cuenta no está esperando su activación.');
    await this.enviarBienvenida(id);
    this.registrarAdmin('alta', actor, `Reenvió el enlace de activación a ${enmascararCorreo(id.correo)} (vence en ${PARAMETROS.enlaceActivarHoras} h). El enlace anterior dejó de servir.`, this.sujeto(id));
  }

  /** Perdió o cambió el celular: al ingresar vuelve a registrar su aplicación autenticadora. */
  reiniciarFactor(sub: string, motivo: string, actor: Actor): void {
    const id = this.identidad(sub);
    if (!id || !id.totp) throw new Error('Esta persona no tiene una aplicación autenticadora registrada.');
    this.almacen.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === sub)!;
      x.totp = undefined;
      x.totpUltimoPaso = undefined;
    });
    const n = this.anularTodas(sub, `Doble factor reiniciado: ${motivo}`, actor);
    this.registrarAdmin('reinicio_factor', actor, `Reinició la aplicación autenticadora: la anterior deja de servir y al ingresar registrará la nueva. Motivo: ${motivo}.${sesionesAnuladas(n)}`, this.sujeto(id));
    this.buzon.enviar({ para: id.correo, asunto: 'Registra de nuevo tu aplicación autenticadora', cuerpo: `Hola, ${id.nombre}.\n\nSe reinició tu doble factor. Los códigos de tu celular anterior ya no sirven. La próxima vez que ingreses te pediremos registrar la aplicación en tu celular nuevo. Si no lo pediste, avisa al oficial de seguridad.` });
  }

  /** RQ-AUT-03: el seg-api avisa cuando la persona tiene un perfil del propio sistema de seguridad. */
  fijarExigeAutenticador(sub: string, valor: boolean): void {
    this.almacen.mutar((e) => (e.identidades.find((i) => i.sub === sub)!.exigeAutenticador = valor));
  }

  anularSesion(sid: string, motivo: string, actor: Actor): void {
    const s = this.sesion(sid);
    this.finalizarSesion(sid, 'anulada', motivo, actor);
    if (s) this.notificaciones.avisar(s.sub, 'Se cerró una de tus sesiones', `Tu sesión en ${s.dispositivo} fue anulada. Motivo: ${motivo}.`, 'aviso', '/cuenta');
  }

  anularSesionesDe(sub: string, motivo: string, actor: Actor): number {
    return this.anularTodas(sub, motivo, actor);
  }

  impacto(tipo: TipoUsuarioId, nueva: Pick<Politica, 'dobleFactor' | 'metodos' | 'sesionMin' | 'inactividadMin' | 'intentos'>): Impacto {
    const actual = this.politica(tipo);
    const activas = this.estado().identidades.filter((i) => i.tipo === tipo && i.estado === 'activa');
    const nuevasConFactor = nueva.dobleFactor === 'obligatorio' && actual.dobleFactor === 'opcional' ? activas.filter((i) => i.factor === null).length : 0;
    const soloApp = nueva.metodos.length === 1 && nueva.metodos[0] === 'app';
    const debenRegistrarApp = nueva.dobleFactor === 'obligatorio' || nueva.metodos.includes('app') ? activas.filter((i) => soloApp && !i.totp).length : 0;
    const sesiones = this.estado().sesiones.filter((s) => s.estado === 'activa' && this.identidad(s.sub)?.tipo === tipo);
    const sesionesSinFactor = nueva.dobleFactor === 'obligatorio' ? sesiones.filter((s) => !s.amr.includes('otp')).length : 0;
    const sesionesAcortadas = sesiones.filter((s) => s.inicio + nueva.sesionMin * MIN < s.venceMax || nueva.inactividadMin < s.inactividadMin).length;
    const cercaDelBloqueo = activas.filter((i) => !i.bloqueada && i.fallidos >= nueva.intentos - 1 && nueva.intentos < actual.intentos).length;
    const lineas: string[] = [];
    if (nuevasConFactor) lineas.push(`${nuevasConFactor} ${nuevasConFactor === 1 ? 'persona activa no usa' : 'personas activas no usan'} doble factor y tendrán que usarlo desde su próximo ingreso.`);
    if (debenRegistrarApp) lineas.push(`${debenRegistrarApp} ${debenRegistrarApp === 1 ? 'persona no tiene' : 'personas no tienen'} aplicación autenticadora: la registrarán en su próximo ingreso.`);
    if (sesionesSinFactor) lineas.push(`${sesionesSinFactor} ${sesionesSinFactor === 1 ? 'sesión abierta entró' : 'sesiones abiertas entraron'} sin segundo factor: al pedir otro aplicativo se les pedirá ingresar de nuevo.`);
    if (sesionesAcortadas) lineas.push(`${sesionesAcortadas} ${sesionesAcortadas === 1 ? 'sesión abierta se acortará' : 'sesiones abiertas se acortarán'} al publicar.`);
    if (cercaDelBloqueo) lineas.push(`${cercaDelBloqueo} ${cercaDelBloqueo === 1 ? 'cuenta queda' : 'cuentas quedan'} a un intento del bloqueo con el nuevo límite.`);
    if (!lineas.length) lineas.push('El cambio no deja a nadie fuera ni cierra sesiones abiertas.');
    return { personasActivas: activas.length, nuevasConFactor, debenRegistrarApp, sesionesAbiertas: sesiones.length, sesionesSinFactor, sesionesAcortadas, cercaDelBloqueo, lineas };
  }

  /** Las políticas guardadas antes de la regla, con documento y doble factor opcional, pasan a una versión nueva con doble factor obligatorio. */
  private aplicarReglaDocumento(): void {
    const pendientes = [...this.politicasVigentes().values()].filter((p) => p.primeraClave === 'documento' && p.dobleFactor !== 'obligatorio');
    if (!pendientes.length) return;
    const ahora = this.reloj.ahora();
    const nuevas = pendientes.map((p): Politica => ({ ...p, dobleFactor: 'obligatorio', version: p.version + 1, publicada: ahora, autor: 'Sistema', sustento: SUSTENTO_FACTOR_DOCUMENTO }));
    this.almacen.mutar((e) => e.politicas.push(...nuevas));
    for (const n of nuevas)
      this.bitacora.registrar({ tipo: 'politica', actor: 'Sistema', actorSub: '', detalle: `Publicó la versión ${n.version} de ${nombreTipo(n.tipo)}. Sustento: ${n.sustento}`, antes: 'Doble factor: Opcional', despues: 'Doble factor: Obligatorio', resultado: 'ok' });
  }

  publicarPolitica(borrador: Omit<Politica, 'version' | 'publicada' | 'autor'>, actor: Actor, cerrarSesiones: boolean): { ok: boolean; mensaje: string } {
    if (borrador.primeraClave === 'documento' && borrador.dobleFactor !== 'obligatorio') {
      this.bitacora.registrar({ tipo: 'politica', actor: actor.nombre, actorSub: actor.sub, detalle: `Publicación rechazada: ${nombreTipo(borrador.tipo)} usa el número de documento como primera contraseña y dejaba el doble factor como opcional.`, resultado: 'denegado' });
      return { ok: false, mensaje: 'Si la primera contraseña es el número de documento, el doble factor tiene que ser obligatorio.' };
    }
    if (esExterno(borrador.tipo) && borrador.metodoIngreso === 'directorio') {
      this.bitacora.registrar({ tipo: 'politica', actor: actor.nombre, actorSub: actor.sub, detalle: `Publicación rechazada: un tipo externo (${nombreTipo(borrador.tipo)}) no puede ingresar por el directorio institucional.`, resultado: 'denegado' });
      return { ok: false, mensaje: 'Un tipo de usuario externo no puede ingresar por el directorio institucional.' };
    }
    const actual = this.politica(borrador.tipo);
    const nueva: Politica = { ...borrador, version: actual.version + 1, publicada: this.reloj.ahora(), autor: actor.nombre };
    const cambios = diferencias(actual, nueva);
    this.almacen.mutar((e) => {
      e.politicas.push(nueva);
      for (const s of e.sesiones.filter((x) => x.estado === 'activa' && e.identidades.find((i) => i.sub === x.sub)?.tipo === nueva.tipo)) {
        s.inactividadMin = nueva.inactividadMin;
        s.venceMax = Math.min(s.venceMax, s.inicio + nueva.sesionMin * MIN);
      }
    });
    this.bitacora.registrar({ tipo: 'politica', actor: actor.nombre, actorSub: actor.sub, detalle: `Publicó la versión ${nueva.version} de ${nombreTipo(nueva.tipo)}. Sustento: ${nueva.sustento}`, antes: cambios.map((c) => `${c.campo}: ${c.antes}`).join(' · ') || '—', despues: cambios.map((c) => `${c.campo}: ${c.despues}`).join(' · ') || '—', resultado: 'ok' });
    if (cerrarSesiones) {
      for (const s of this.estado().sesiones.filter((x) => x.estado === 'activa' && this.identidad(x.sub)?.tipo === nueva.tipo && x.navegador !== this.navegador))
        this.finalizarSesion(s.sid, 'anulada', `Nueva versión ${nueva.version} de la política`, actor);
    }
    return { ok: true, mensaje: `Se publicó la versión ${nueva.version} de ${nombreTipo(nueva.tipo)}.` };
  }

  // ---------- Tipos de usuario (los métodos que cambian algo solo los llama el seg-api, que revisa el permiso) ----------
  problemaTipoUsuario(nombre: string, excluir?: TipoUsuarioId): string {
    const v = textoCatalogo(nombre);
    if (!v) return 'Escribe el nombre.';
    if (v.length < 3) return 'Usa al menos 3 letras.';
    if (v.length > 40) return 'Usa como máximo 40 caracteres.';
    if (!/^[\p{L}\d][\p{L}\d .,()/-]*$/u.test(v)) return 'Usa solo letras, números, espacios y . , ( ) / -';
    const igual = this.tiposUsuario().find((t) => t.id !== excluir && sinTildes(t.nombre) === sinTildes(v));
    if (igual) return igual.inactivo ? `Ya existe y está desactivado: ${igual.nombre}. Actívalo en lugar de crear otro.` : `Ya existe: ${igual.nombre}.`;
    return '';
  }
  /** El tipo nuevo empieza con la política del que se parece: así nunca queda alguien sin reglas de ingreso. */
  crearTipoUsuario(nombre: string, parecido: TipoUsuarioId, actor: Actor): TipoUsuario {
    const p = this.problemaTipoUsuario(nombre);
    if (p) throw new Error(p);
    const base = tipoUsuarioDef(parecido);
    if (!base) throw new Error('Elige a qué tipo se parece.');
    const v = textoCatalogo(nombre);
    const raiz = sinTildes(v).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tipo';
    let id: TipoUsuarioId = `tu-${raiz}`;
    for (let n = 2; tipoUsuarioDef(id); n++) id = `tu-${raiz}-${n}`;
    const t: TipoUsuario = { id, nombre: v, externo: base.externo };
    const origen = this.politica(parecido);
    const politica: Politica = { ...structuredClone(origen), tipo: id, version: 1, publicada: this.reloj.ahora(), autor: actor.nombre, sustento: `Versión inicial: empieza igual que ${base.nombre} (v${origen.version}).` };
    this.almacen.mutar((e) => {
      e.tiposUsuario = [...(e.tiposUsuario ?? []), t];
      e.politicas.push(politica);
    });
    this.bitacora.registrar({ tipo: 'politica', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Publicó la versión 1 de ${v}. Sustento: ${politica.sustento}`, resultado: 'ok' });
    return t;
  }
  renombrarTipoUsuario(id: TipoUsuarioId, nombre: string, actor: Actor): TipoUsuario {
    const t = tipoUsuarioDef(id);
    if (!t) throw new Error('Ese tipo de usuario ya no existe.');
    const p = this.problemaTipoUsuario(nombre, id);
    if (p) throw new Error(p);
    const v = textoCatalogo(nombre);
    if (v === t.nombre) throw new Error('El nombre es el mismo.');
    this.guardarTipo({ ...t, nombre: v });
    this.bitacora.registrar({ tipo: 'catalogo', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Cambió el nombre del tipo de usuario ${t.nombre} por ${v}.`, antes: t.nombre, despues: v, resultado: 'ok' });
    return { ...t, nombre: v };
  }
  /** Devuelve si quedó activo. */
  alternarTipoUsuario(id: TipoUsuarioId, motivo: string, actor: Actor): boolean {
    const t = tipoUsuarioDef(id);
    if (!t) throw new Error('Ese tipo de usuario ya no existe.');
    if (id === 'personal_pae') throw new Error('Este tipo no se desactiva: lo usan quienes administran la consola.');
    const m = exigirMotivo(motivo);
    this.guardarTipo({ ...t, inactivo: !t.inactivo });
    this.bitacora.registrar({ tipo: 'catalogo', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `${t.inactivo ? 'Activó' : 'Desactivó'} el tipo de usuario ${t.nombre}. Motivo: ${m}.`, resultado: 'ok' });
    return !!t.inactivo;
  }
  private guardarTipo(t: TipoUsuario): void {
    this.almacen.mutar((e) => {
      const l = e.tiposUsuario ?? [];
      e.tiposUsuario = l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? t : x)) : [...l, t];
    });
  }

  /** Cambia el orden de los aplicativos: así se listan en Tus sistemas y en los selectores. Solo lo llama el seg-api. */
  ordenarClientes(ids: string[], actor: Actor): void {
    const actuales = this.estado().clientes.map((c) => c.clientId);
    if (ids.length !== actuales.length || new Set(ids).size !== ids.length || ids.some((id) => !actuales.includes(id))) throw new Error('La lista de aplicativos cambió mientras ordenabas. Vuelve a intentarlo.');
    if (ids.every((id, k) => id === actuales[k])) return;
    this.almacen.mutar((e) => (e.clientes = ids.map((id) => e.clientes.find((c) => c.clientId === id)!)));
    this.registrarAdmin('aplicativo', actor, `Cambió el orden de los aplicativos: ${ids.map((id, k) => `${k + 1}. ${this.cliente(id)?.nombre ?? id}`).join(', ')}.`, { antes: actuales.join(' · '), despues: ids.join(' · ') });
  }

  guardarCliente(c: ClienteOidc, actor: Actor): void {
    const existe = !!this.cliente(c.clientId);
    const antes = this.cliente(c.clientId);
    this.almacen.mutar((e) => {
      const i = e.clientes.findIndex((x) => x.clientId === c.clientId);
      // Editar los datos no activa ni da de baja: eso tiene su propia acción.
      if (i >= 0) e.clientes[i] = { ...c, estado: e.clientes[i].estado, baja: e.clientes[i].baja, motivoBaja: e.clientes[i].motivoBaja };
      else e.clientes.push(c);
    });
    this.registrarAdmin('aplicativo', actor, existe ? `Actualizó el aplicativo ${c.nombre} (${c.clientId}).` : `Registró el aplicativo ${c.nombre} (${c.clientId}) con PKCE obligatorio y sin pantalla de consentimiento.`, {
      sujeto: c.nombre,
      aplicativo: c.clientId,
      antes: antes ? `retorno: ${antes.uris.join(', ')}` : undefined,
      despues: `retorno: ${c.uris.join(', ')}`,
    });
  }

  alternarCliente(clientId: string, motivo: string, actor: Actor): void {
    const c = this.cliente(clientId);
    if (!c) throw new Error('El aplicativo ya no existe.');
    const m = exigirMotivo(motivo);
    const estado = c.estado === 'activo' ? 'inactivo' : 'activo';
    this.almacen.mutar((e) => {
      const x = e.clientes.find((y) => y.clientId === clientId)!;
      x.estado = estado;
      x.baja = estado === 'inactivo' ? this.reloj.ahora() : undefined;
      x.motivoBaja = estado === 'inactivo' ? m : undefined;
    });
    this.registrarAdmin('aplicativo', actor, estado === 'activo' ? `Volvió a activar el aplicativo ${c.nombre}. Motivo: ${m}.` : `Dio de baja el aplicativo ${c.nombre}. Nadie puede entrar hasta que se active. Motivo: ${m}.`, { sujeto: c.nombre, aplicativo: clientId, antes: c.estado === 'activo' ? 'activo' : 'de baja', despues: estado === 'activo' ? 'activo' : 'de baja' });
  }

  /** Qué impide guardar la conexión. La pantalla lo muestra al escribir y guardarConexion() lo vuelve a revisar. */
  problemaConexion(d: DatosConexion): { campo: 'nombre' | 'aplicativo' | 'destino' | 'datos' | 'uso' | 'rotarDias' | 'url'; texto: string; otra?: CuentaServicio } | null {
    const igual = (a: string, b: string) => sinTildes(a.trim()) === sinTildes(b.trim());
    const otras = this.estado().cuentas.filter((c) => c.id !== d.id);
    const nombre = d.nombre.trim();
    if (nombre.length < 3) return { campo: 'nombre', texto: 'Escribe el nombre.' };
    const repetida = otras.find((c) => igual(c.nombre, nombre));
    if (repetida) return { campo: 'nombre', texto: `Ya existe una conexión llamada ${repetida.nombre}.`, otra: repetida };
    const app = this.cliente(d.aplicativo);
    if (!app && d.aplicativo !== APP_CONSOLA.clientId) return { campo: 'aplicativo', texto: 'Elige el aplicativo.' };
    if (app && app.estado !== 'activo' && this.conexion(d.id ?? '')?.aplicativo !== d.aplicativo) return { campo: 'aplicativo', texto: `${app.nombre} está de baja.` };
    if (d.destino.trim().length < 2) return { campo: 'destino', texto: 'Elige el sistema al que se conecta.' };
    if (d.url.trim() && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(d.url.trim())) return { campo: 'url', texto: 'Debe empezar con https:// y no llevar espacios.' };
    if (!d.datos.length) return { campo: 'datos', texto: 'Elige al menos un dato.' };
    const misma = otras.find((c) => c.aplicativo === d.aplicativo && igual(c.destino ?? '', d.destino) && !!c.envia === d.envia && d.datos.some((x) => (c.datos ?? []).some((y) => igual(x, y))));
    if (misma) return { campo: 'datos', texto: `${misma.nombre} ya usa ${(misma.datos ?? []).filter((y) => d.datos.some((x) => igual(x, y))).join(', ')} de ${misma.destino}.`, otra: misma };
    if (d.uso.trim().length < 10) return { campo: 'uso', texto: 'Escribe para qué sirve (al menos 10 letras).' };
    if (!PLAZOS_CLAVE.includes(d.rotarDias)) return { campo: 'rotarDias', texto: 'Elige cada cuánto se cambia la clave.' };
    return null;
  }

  /** Claves escritas en el formulario que esperan la confirmación. Nunca se guardan en el navegador. */
  readonly clavesPorGuardar = new Map<string, string>();

  async guardarConexion(d: DatosConexion, actor: Actor, dada?: string): Promise<CuentaServicio> {
    const problema = this.problemaConexion(d);
    if (problema) throw new Error(problema.texto);
    if (d.conClave && !dada) throw new Error('Vuelve atrás y escribe otra vez la clave: no se guarda al recargar la página.');
    const cod = (t: string) => sinTildes(t.trim()).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const campos = { nombre: d.nombre.trim(), aplicativo: d.aplicativo, destino: d.destino.trim(), datos: d.datos.map((x) => x.trim()), envia: d.envia, uso: d.uso.trim(), rotarDias: d.rotarDias, url: d.url.trim() || undefined, alcance: d.datos.map((x) => `${cod(d.destino)}.${cod(x)}:${d.envia ? 'escribir' : 'leer'}`) };
    const texto = (c: Pick<CuentaServicio, 'destino' | 'datos' | 'envia' | 'rotarDias'>) => `${c.destino} · ${(c.datos ?? []).join(', ')} · ${c.envia ? 'lee y envía' : 'solo lee'} · clave cada ${c.rotarDias} días`;
    const antes = d.id ? this.conexion(d.id) : undefined;
    if (d.id && !antes) throw new Error('La conexión ya no existe.');
    if (antes) {
      const cambiaConexion = !!dada || (antes.url ?? '') !== (campos.url ?? '') || antes.aplicativo !== campos.aplicativo || antes.destino !== campos.destino || (antes.datos ?? []).join('|') !== campos.datos.join('|') || !!antes.envia !== campos.envia;
      const nueva = dada ? { huella: await this.huella(dada), claveDada: true, versionSecreto: antes.versionSecreto + 1, ultimaRotacion: this.reloj.ahora() } : {};
      if (dada) this.boveda.mutar((b) => (b[antes.id] = dada));
      const cambiaPermiso = antes.destino !== campos.destino || (antes.datos ?? []).join('|') !== campos.datos.join('|') || !!antes.envia !== campos.envia;
      this.almacen.mutar((e) => {
        const x = e.cuentas.find((y) => y.id === antes.id)!;
        // Los permisos de las conexiones de prueba se respetan si no cambió a qué se conecta.
        Object.assign(x, campos, nueva, cambiaConexion ? { prueba: undefined } : {}, cambiaPermiso ? {} : { alcance: x.alcance });
      });
      this.registrarAdmin('cuenta_servicio', actor, `Editó la conexión ${campos.nombre}.${dada ? ' Cambió la clave (no se muestra).' : ''}${cambiaConexion ? ' Hay que volver a probarla.' : ''}`, { sujeto: `${antes.id} · ${campos.nombre}`, aplicativo: campos.aplicativo, antes: texto(antes), despues: texto(campos) });
      return this.conexion(antes.id)!;
    }
    const ahora = this.reloj.ahora();
    const n = Math.max(0, ...this.estado().cuentas.map((c) => Number(c.id.slice(3)) || 0)) + 1;
    const id = `CS-${String(n).padStart(2, '0')}`;
    const secreto = dada || tokenAleatorio(32);
    this.boveda.mutar((b) => (b[id] = secreto));
    const cuenta: CuentaServicio = { ...campos, ...(dada ? { claveDada: true } : {}), id, ultimaRotacion: ahora, versionSecreto: 1, huella: await this.huella(secreto), estado: 'activa', creado: ahora };
    this.almacen.mutar((e) => e.cuentas.push(cuenta));
    this.registrarAdmin('cuenta_servicio', actor, `Creó la conexión ${campos.nombre} con ${campos.destino}. La clave se guardó y no se muestra.`, { sujeto: `${id} · ${campos.nombre}`, aplicativo: campos.aplicativo, antes: '—', despues: texto(campos) });
    return cuenta;
  }

  async rotarSecreto(id: string, actor: Actor): Promise<void> {
    const c = this.conexion(id);
    if (!c) throw new Error('La conexión ya no existe.');
    if (c.claveDada) throw new Error(`La clave de ${c.nombre} la da ${c.destino}. Escríbela en Editar.`);
    const secreto = tokenAleatorio(32);
    const huella = await this.huella(secreto);
    this.boveda.mutar((b) => (b[id] = secreto));
    this.almacen.mutar((e) => {
      const x = e.cuentas.find((y) => y.id === id)!;
      x.versionSecreto += 1;
      x.ultimaRotacion = this.reloj.ahora();
      x.huella = huella;
      x.prueba = undefined;
    });
    this.registrarAdmin('cuenta_servicio', actor, `Cambió la clave de ${c.nombre}. La nueva se guardó y no se muestra.`, { sujeto: `${id} · ${c.nombre}`, aplicativo: c.aplicativo, antes: `versión ${c.versionSecreto}`, despues: `versión ${c.versionSecreto + 1}` });
  }

  alternarCuenta(id: string, motivo: string, actor: Actor): void {
    const c = this.conexion(id);
    if (!c) throw new Error('La conexión ya no existe.');
    const m = exigirMotivo(motivo);
    const estado = c.estado === 'activa' ? 'suspendida' : 'activa';
    this.almacen.mutar((e) => {
      const x = e.cuentas.find((y) => y.id === id)!;
      x.estado = estado;
      if (estado === 'activa') x.prueba = undefined;
    });
    this.registrarAdmin('cuenta_servicio', actor, `${estado === 'activa' ? 'Activó' : 'Desactivó'} la conexión ${c.nombre}. Motivo: ${m}.`, { sujeto: `${id} · ${c.nombre}`, aplicativo: c.aplicativo, antes: c.estado === 'activa' ? 'activa' : 'desactivada', despues: estado === 'activa' ? 'activa' : 'desactivada' });
  }

  private async huella(secreto: string): Promise<string> {
    return hex(await sha256(secreto)).slice(0, 16);
  }

  /** Para la demo: prueba de que el código del doble factor no está en ninguna parte del estado del idp. */
  estadoComoTexto(): string {
    return JSON.stringify(this.estado());
  }
}

export interface Cambio {
  campo: string;
  antes: string;
  despues: string;
}

const ETIQUETAS_POLITICA: [keyof Politica, string, (v: unknown) => string][] = [
  ['dobleFactor', 'Doble factor', (v) => (v === 'obligatorio' ? 'Obligatorio' : 'Opcional')],
  ['metodos', 'Métodos', (v) => (v as string[]).map((m) => (m === 'app' ? 'Aplicación autenticadora' : 'Código al correo')).join(' y ')],
  ['metodoIngreso', 'Con qué se comprueba la contraseña', (v) => (v === 'directorio' ? 'Directorio institucional (LDAPS)' : 'Cuenta del PAE')],
  ['primeraClave', 'Primera contraseña', (v) => (v === 'documento' ? 'Su número de documento (la cambia al ingresar)' : 'Enlace al correo')],
  ['sesionMin', 'Duración de la sesión', (v) => `${v} min`],
  ['inactividadMin', 'Cierre por inactividad', (v) => `${v} min`],
  ['intentos', 'Intentos antes del bloqueo', (v) => String(v)],
  ['diasSinIngreso', 'Días sin ingreso para suspender', (v) => `${v} días`],
  ['sesionUnica', 'Una sola sesión a la vez', (v) => (v ? 'Sí' : 'No')],
  ['ventanaUnica', 'Una sola ventana a la vez', (v) => (v ? 'Sí' : 'No')],
];

/** Regla fija: quien recibe su número de documento como primera contraseña necesita doble factor obligatorio, porque el documento no es secreto. */
export const SUSTENTO_FACTOR_DOCUMENTO = 'Regla del sistema: si la primera contraseña es el número de documento, el doble factor es obligatorio.';

/** El doble factor se exige si la política lo dice o si la primera contraseña es el número de documento. */
export function exigeFactor(p: Pick<Politica, 'dobleFactor' | 'primeraClave'>): boolean {
  return p.dobleFactor === 'obligatorio' || p.primeraClave === 'documento';
}

export function diferencias(a0: Politica, b0: Politica): Cambio[] {
  // Las versiones guardadas antes de existir la primera contraseña usan el enlace al correo.
  const [a, b] = [a0, b0].map((p) => ({ ...p, primeraClave: p.primeraClave ?? 'enlace' }));
  return ETIQUETAS_POLITICA.filter(([k]) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(([k, campo, f]) => ({ campo, antes: f(a[k]), despues: f(b[k]) }));
}

export function valorPolitica(p: Politica): { campo: string; valor: string }[] {
  return ETIQUETAS_POLITICA.map(([k, campo, f]) => ({ campo, valor: f(p[k]) }));
}

/** Qué datos cambian, en palabras simples. */
/** Tipo de usuario, unidad y cargo: lo que mueve sus accesos. */
export interface CuentaPersona {
  tipo: TipoUsuarioId;
  unidad: string;
  cargo: string;
}
export interface CambioCuenta {
  campo: 'tipo de usuario' | 'unidad' | 'cargo';
  antes: string;
  despues: string;
}
/** Qué cambia del tipo, la unidad y el cargo, con su antes y su después (para leer). */
export function cambiosCuenta(i: Identidad, d: CuentaPersona): CambioCuenta[] {
  const l: CambioCuenta[] = [];
  if (i.tipo !== d.tipo) l.push({ campo: 'tipo de usuario', antes: nombreTipo(i.tipo), despues: nombreTipo(d.tipo) });
  if (i.unidad !== d.unidad.trim()) l.push({ campo: 'unidad', antes: i.unidad, despues: d.unidad.trim() });
  if ((i.cargo ?? '') !== d.cargo.trim()) l.push({ campo: 'cargo', antes: i.cargo ?? '', despues: d.cargo.trim() });
  return l;
}

export function cambiosPersona(i: Identidad, d0: DatosPersona, correo: string, modalidad?: string, extra?: { correoPersonal?: string; foto?: string }): string[] {
  const a = datosDe(i);
  const d = limpiarPersona(d0);
  const l: string[] = [];
  if (a.nombres !== d.nombres || a.apellidoPaterno !== d.apellidoPaterno || (a.apellidoMaterno ?? '') !== d.apellidoMaterno) l.push('nombres y apellidos');
  if (a.tipoDocumento !== d.tipoDocumento || a.numeroDocumento !== d.numeroDocumento) l.push('documento');
  if (a.sexo !== d.sexo) l.push('sexo');
  if (a.nacimiento !== d.nacimiento) l.push('fecha de nacimiento');
  if (a.celular !== d.celular) l.push('celular');
  if (a.grado !== d.grado) l.push('grado académico');
  if ((i.modalidad ?? '') !== (modalidad ?? '')) l.push('modalidad de trabajo');
  if (i.correo !== correo) l.push('correo institucional');
  if (extra && (i.correoPersonal ?? '') !== (extra.correoPersonal?.trim().toLowerCase() ?? '')) l.push('correo personal');
  if (extra && (i.foto ?? '') !== (extra.foto ?? '')) l.push('foto');
  return l;
}
