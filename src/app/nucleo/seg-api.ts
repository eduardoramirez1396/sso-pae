import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from './persistencia';
import { DIA as DIA_MS, Reloj } from './reloj';
import { Bitacora, Buzon, Notificaciones } from './externos';
import { Actor, CambioCuenta, cambiosCuenta, CuentaPersona, exigeFactor, Idp, IP_LOCAL, RespuestaPersona } from './idp';
import { decodificarJwt, Jwk, verificarFirmaJwt } from './cripto';
import { AccionApp, Asignacion, CanalAviso, DecisionRevision, EventoAviso, OrigenAcceso, Restriccion, Tono, Delegacion, EstadoSeg, ItemRevision, RevisionAccesos, Identidad, ModuloApp, OpcionApp, OpcionPerfil, PerfilCatalogo, PermisosDelegados, ReglaAcceso, SolicitudAcceso, TipoUnidad, TipoUnidadDef, TipoUsuarioId, Unidad } from './modelo';
import { ambitoDe, asignacionesSemilla, AUDIENCIA_API, conAbreviaturas, conectarTiposUnidad, conProvincias, delegacionesSemilla, EMISOR, ESTRUCTURAS_SEMILLA, nombreTipo, nombreTipoUnidad, PERFILES, rutasDe, siglaUnidad, solicitudesSemilla, TIPOS_USUARIO, tipoUnidadDef, todosTiposUnidad, unidadesSemilla } from './semilla';
import { ubicacionTexto } from './ubigeo';

export type Permiso =
  | 'consola'
  | 'identidades.ver'
  | 'identidades.crear'
  | 'identidades.aprobar'
  | 'identidades.importar'
  | 'identidades.suspender'
  | 'identidades.reactivar'
  | 'identidades.baja'
  | 'identidades.desbloquear'
  | 'identidades.editar'
  | 'identidades.clave'
  | 'catalogos'
  | 'identidades.sesiones'
  | 'accesos.asignar'
  | 'delegaciones'
  | 'politicas.ver'
  | 'politicas.publicar'
  | 'aplicativos'
  | 'cuentas'
  | 'sesiones'
  | 'claves.ver'
  | 'bitacora'
  | 'solicitudes'
  | 'reportes'
  | 'unidades'
  | 'revisiones'
  | 'revisiones.revisar'
  | 'perfiles'
  | 'cargos'
  | 'restricciones.ver'
  | 'restricciones'
  | 'reemplazos'
  | 'notificaciones';

/** Lo que pasa con sus accesos al cambiar su tipo, su unidad o su cargo. */
export interface EfectoCambioCuenta {
  /** Por qué no se puede hacer, o null. */
  problema: string | null;
  cambios: CambioCuenta[];
  /** Accesos que se le quitan y por qué. */
  quitar: { id: string; perfil: string; ambito: string; motivo: string }[];
  /** Accesos que le llegarán solos por su cargo o grupo nuevos. */
  llegan: { perfil: string; ambito: string; motivo: string }[];
  /** Sesiones abiertas que se cierran (solo si cambia el tipo). */
  sesiones: number;
  /** Si era responsable de accesos y cambia de unidad: la unidad que se queda sin responsable. */
  dejaDeSer: string | null;
  /** Accesos que tenía por revisar y que pasan a otra persona. */
  revisiones: number;
  /** Sus pedidos de acceso pendientes que ya no sirven y se cancelan. */
  pedidos: { id: string; perfil: string; ambito: string; motivo: string }[];
}

/** Lo que pasa al dar de baja una cuenta. */
export interface EfectoBaja {
  accesos: number;
  /** Accesos que había prestado como reemplazo y que se quitan con los suyos. */
  prestados: number;
  dejaDeSer: string | null;
  revisiones: number;
  pedidos: number;
}

export type Rol = 'oficial' | 'admin' | 'organizador';

export interface ContextoConsola {
  rol: Rol | null;
  rolNombre: string;
  unidad?: string;
  delegacion?: Delegacion;
  permisos: Set<Permiso>;
}

const TODOS: Permiso[] = ['consola', 'identidades.ver', 'identidades.crear', 'identidades.aprobar', 'identidades.importar', 'identidades.suspender', 'identidades.reactivar', 'identidades.baja', 'identidades.desbloquear', 'identidades.editar', 'identidades.clave', 'identidades.sesiones', 'accesos.asignar', 'delegaciones', 'politicas.ver', 'politicas.publicar', 'aplicativos', 'cuentas', 'sesiones', 'claves.ver', 'bitacora', 'solicitudes', 'reportes', 'unidades', 'revisiones', 'revisiones.revisar', 'perfiles', 'cargos', 'restricciones.ver', 'restricciones', 'reemplazos', 'notificaciones', 'catalogos'];
const DEL_ADMIN: Permiso[] = ['consola', 'identidades.ver', 'identidades.crear', 'identidades.aprobar', 'identidades.importar', 'identidades.suspender', 'identidades.reactivar', 'identidades.baja', 'identidades.editar', 'identidades.clave', 'identidades.sesiones', 'accesos.asignar', 'delegaciones', 'politicas.ver', 'aplicativos', 'cuentas', 'sesiones', 'claves.ver', 'bitacora', 'solicitudes', 'reportes', 'unidades', 'revisiones.revisar', 'perfiles', 'cargos', 'restricciones.ver', 'reemplazos', 'notificaciones', 'catalogos'];

export const NOMBRE_PERMISO_DELEGADO: Record<keyof PermisosDelegados, string> = {
  crear: 'Registrar a sus compañeros (un administrador aprueba)',
  asignarAccesos: 'Darles y quitarles accesos',
  suspender: 'Suspender una cuenta',
  cerrarSesiones: 'Cerrar sus sesiones abiertas',
  baja: 'Dar de baja una cuenta',
};

/** Avisos que manda el sistema: a quién y por qué canal de fábrica. */
export const EVENTOS_AVISO: { id: EventoAviso; nombre: string; quien: string; descripcion: string; fabrica: CanalAviso }[] = [
  { id: 'solicitud_nueva', nombre: 'Llega una solicitud de acceso', quien: 'Quienes pueden aprobarla', descripcion: 'Aparece en su bandeja de aprobaciones.', fabrica: { sistema: true, correo: true } },
  { id: 'solicitud_resultado', nombre: 'Se decide una solicitud', quien: 'Quien la pidió y la persona beneficiada', descripcion: 'Aprobada o rechazada, con el comentario de quien decidió.', fabrica: { sistema: true, correo: true } },
  { id: 'alta_pendiente', nombre: 'Un responsable de accesos pide un alta', quien: 'Oficial y administradores', descripcion: 'La cuenta queda por aprobar.', fabrica: { sistema: true, correo: false } },
  { id: 'revision', nombre: 'Revisión periódica abierta o por vencer', quien: 'Cada responsable de revisar', descripcion: 'Al abrirla y con cada recordatorio.', fabrica: { sistema: true, correo: true } },
  { id: 'reemplazo', nombre: 'Reemplazo por vacaciones o licencia', quien: 'El titular y quien lo reemplaza', descripcion: 'Qué accesos se prestaron y hasta cuándo.', fabrica: { sistema: true, correo: true } },
  { id: 'conflicto', nombre: 'Combinación prohibida encontrada', quien: 'Oficial de seguridad', descripcion: 'Una regla nueva encontró personas que ya tienen los dos perfiles.', fabrica: { sistema: true, correo: false } },
];

export interface PasoDecision {
  n: number;
  texto: string;
  ok: boolean;
}

export interface Recurso {
  modulo?: ModuloApp;
  opcion?: OpcionApp;
  accion?: AccionApp;
  activo: boolean;
  texto: string;
}

export interface Evaluacion {
  permitido: boolean;
  pasos: PasoDecision[];
  otorgan: string[];
}

export type RespuestaApi<T> = { status: 200; cuerpo: T } | { status: 401 | 403; cuerpo: { error: string; error_description: string } };

export interface MiContexto {
  sub: string;
  tipo_usuario: string;
  aplicativos: { client_id: string; perfil_activo: string | null; perfiles: { asignacion: string; codigo: string; nombre: string; ambito: string; permisos: string[] }[] }[];
  consola: { rol: string | null; unidad?: string };
  generado: string;
}

/**
 * El seg-api simulado. Responde qué puedes: perfiles, ámbitos y la administración delegada.
 * Valida la credencial con la clave pública en caché, sin llamar al idp (escenario Q-06).
 */
@Injectable({ providedIn: 'root' })
export class SegApi {
  private readonly reloj = inject(Reloj);
  private readonly idp = inject(Idp);
  private readonly bitacora = inject(Bitacora);
  private readonly notif = inject(Notificaciones);
  private readonly buzon = inject(Buzon);
  private readonly almacen = new Almacen<EstadoSeg>('seg', () => ({ asignaciones: [], delegaciones: [] }));
  private jwksCache: Jwk[] = [];

  readonly estado = this.almacen.valor;
  private readonly _tipos = conectarTiposUnidad(() => this.estado().tiposUnidad ?? []);
  /** Catálogo de perfiles: los de la semilla y los de aplicativos registrados después. */
  readonly catalogo = computed<PerfilCatalogo[]>(() => {
    const e = this.estado();
    return [...PERFILES, ...(e.perfilesExtra ?? [])].map((p) => ({ ...p, ...(e.perfilesEditados?.[p.id] ?? {}) }));
  });
  readonly delegaciones = computed(() => this.estado().delegaciones);
  readonly solicitudes = computed(() => [...(this.estado().solicitudes ?? [])].sort((a, b) => b.creada - a.creada));
  /** Catálogo de unidades del PAE: de aquí salen las unidades, ámbitos y grupos de todo el sistema. */
  readonly unidades = computed(() => this.estado().unidades ?? []);
  readonly unidadesActivas = computed(() => this.unidades().filter((u) => u.estado === 'activa'));
  /** Ámbitos posibles de un acceso: la sede y las unidades que no son oficinas de la sede. */
  readonly ambitos = computed(() => this.unidadesActivas().filter((u) => u.tipo !== 'oficina').map((u) => u.nombre));
  readonly reglas = computed(() => [...(this.estado().reglas ?? [])].sort((a, b) => b.creada - a.creada));
  readonly revisiones = computed(() => [...(this.estado().revisiones ?? [])].sort((a, b) => b.creada - a.creada));
  readonly restricciones = computed(() => [...(this.estado().restricciones ?? [])].sort((a, b) => b.creada - a.creada));

  iniciar(): void {
    const ahora = this.reloj.ahora();
    if (this.almacen.existe() && this.estado().asignaciones.length) {
      if ((this.estado().versionDatos ?? 1) < 2)
        this.almacen.mutar((e) => {
          e.unidades ??= unidadesSemilla(ahora);
          this.vencimientosDemo(e, ahora);
          e.versionDatos = 2;
        });
      // Versión 3: las unidades territoriales y las empresas proveedoras no dependen de otra unidad.
      if ((this.estado().versionDatos ?? 1) < 3)
        this.almacen.mutar((e) => {
          for (const u of e.unidades ?? []) if (u.tipo === 'ut' || u.tipo === 'empresa') delete u.padre;
          e.versionDatos = 3;
        });
      // Versión 4: cada unidad tiene su abreviatura.
      if ((this.estado().versionDatos ?? 1) < 4)
        this.almacen.mutar((e) => {
          conAbreviaturas(e.unidades ?? []);
          e.versionDatos = 4;
        });
      // Versión 5: la región pasa a ser departamento, con provincia opcional.
      if ((this.estado().versionDatos ?? 1) < 5)
        this.almacen.mutar((e) => {
          conProvincias(e.unidades ?? []);
          e.versionDatos = 5;
        });
      // Versión 6: perfiles por cargo, combinaciones prohibidas, delegaciones temporales y origen de cada acceso.
      if ((this.estado().versionDatos ?? 1) < 6)
        this.almacen.mutar((e) => {
          this.gobiernoDemo(e, ahora);
          e.versionDatos = 6;
        });
      // Versión 7: todas las combinaciones prohibidas que tienen sentido para el PAE.
      if ((this.estado().versionDatos ?? 1) < 7)
        this.almacen.mutar((e) => {
          this.prohibidasDemo(e, ahora);
          e.versionDatos = 7;
        });
      return;
    }
    const e: EstadoSeg = { asignaciones: asignacionesSemilla(ahora, this.idp.identidades()), delegaciones: delegacionesSemilla(ahora), solicitudes: solicitudesSemilla(ahora), unidades: unidadesSemilla(ahora), reglas: [], versionDatos: 7 };
    this.vencimientosDemo(e, ahora);
    this.gobiernoDemo(e, ahora);
    this.almacen.fijar(e);
  }

  /** Demo: un perfil por cargo, dos combinaciones prohibidas, una delegación temporal y el origen de cada acceso. */
  private gobiernoDemo(e: EstadoSeg, ahora: number): void {
    const ids = this.idp.identidades();
    const porCodigo = new Map(ids.map((i) => [i.codigo, i]));
    for (const a of e.asignaciones) if (!a.origen) a.origen = 'directo';
    for (const s of e.solicitudes ?? []) {
      const a = s.asignacion ? e.asignaciones.find((x) => x.id === s.asignacion) : undefined;
      if (a) Object.assign(a, { origen: 'solicitud', solicitud: s.id });
    }
    // Perfil por cargo: todo supervisor de plantas recibe Supervisión de plantas en su unidad.
    e.reglas ??= [];
    if (!e.reglas.some((r) => r.cargos?.length)) {
      const id = `R-${String(e.reglas.length + 1).padStart(2, '0')}`;
      e.reglas.push({ id, perfil: 'p-sup', tipos: [], unidades: [], cargos: ['Supervisor de plantas'], ambito: 'propia', automatica: true, motivo: 'Funciones del cargo según el manual de perfiles de puesto (dato ficticio).', creada: ahora - 60 * DIA_MS, creadaPor: 'Carga inicial', estado: 'vigente' });
      let n = e.asignaciones.length;
      for (const i of ids.filter((x) => x.cargo === 'Supervisor de plantas' && x.estado !== 'baja')) {
        const amb = ambitoDe(i.unidad);
        const ya = e.asignaciones.find((a) => a.sub === i.sub && a.perfil === 'p-sup' && a.ambito === amb);
        if (ya) Object.assign(ya, { regla: id, origen: 'cargo' });
        else e.asignaciones.push({ id: `A-${String(++n).padStart(3, '0')}`, sub: i.sub, perfil: 'p-sup', ambito: amb, desde: ahora - 60 * DIA_MS, otorgadoPor: 'Carga inicial', regla: id, origen: 'cargo' });
      }
    }
    this.prohibidasDemo(e, ahora);
    // Delegación temporal: el gestor de compras sale de vacaciones y presta su acceso a un asistente de su unidad.
    const titular = porCodigo.get('u18');
    const suplente = ids.find((x) => x.unidad === 'UT Amazonas' && x.cargo === 'Asistente técnico' && x.estado === 'activa');
    const prestado = titular && e.asignaciones.find((a) => a.sub === titular.sub && a.perfil === 'p-gc' && !a.hasta);
    if (titular && suplente && prestado && !e.asignaciones.some((a) => a.reemplazo)) {
      e.asignaciones.push({ id: `A-${String(e.asignaciones.length + 1).padStart(3, '0')}`, sub: suplente.sub, perfil: prestado.perfil, ambito: prestado.ambito, desde: ahora - 3 * DIA_MS, hasta: ahora + 11 * DIA_MS, otorgadoPor: 'Martín Rojas Vela', origen: 'reemplazo', reemplazo: { aid: prestado.id, titular: titular.sub, motivo: 'Vacaciones del titular (dato ficticio).' } });
    }
  }

  /**
   * Combinaciones que nadie puede tener juntas. Cada una responde a un riesgo real del PAE:
   * quien registra no aprueba, quien compra no supervisa, quien evalúa no oferta y quien administra
   * los accesos no opera. Se agregan las que falten, sin tocar las que ya existen ni las retiradas.
   */
  private prohibidasDemo(e: EstadoSeg, ahora: number): void {
    const base: [string, string, string][] = [
      ['p-gc', 'p-jut', 'Quien registra un proceso de compra no puede aprobarlo.'],
      ['p-cgc-miembro', 'p-prov-rep', 'Quien evalúa ofertas en el comité no puede presentar ofertas como proveedor.'],
      ['p-ctt', 'p-jut', 'Quien programa las entregas y registra sus actas no puede aprobarlas ni anularlas: eso lo hace la jefatura.'],
      ['p-gc', 'p-sup', 'Quien compra a los proveedores no puede supervisar sus plantas y almacenes: sería juez y parte.'],
      ['p-cgc-pres', 'p-prov-rep', 'Quien preside el comité no puede presentar ofertas como proveedor.'],
      ['p-cgc-miembro', 'p-prov-cal', 'Nadie del comité puede trabajar para un proveedor: no puede evaluar a quien le paga.'],
      ['p-cgc-pres', 'p-prov-cal', 'Nadie del comité puede trabajar para un proveedor: no puede evaluar a quien le paga.'],
      ['p-seg-admin', 'p-gc', 'Quien administra los accesos no puede comprar: podría darse lo que necesita sin control.'],
      ['p-seg-admin', 'p-jut', 'Quien administra los accesos no puede aprobar: podría darse lo que necesita sin control.'],
      ['p-seg-oficial', 'p-gc', 'El oficial de seguridad revisa a todos: no puede comprar.'],
      ['p-seg-oficial', 'p-jut', 'El oficial de seguridad revisa a todos: no puede aprobar.'],
    ];
    e.restricciones ??= [];
    for (const [a, b, motivo] of base) {
      if (e.restricciones.some((r) => r.perfiles.includes(a) && r.perfiles.includes(b))) continue;
      e.restricciones.push({ id: `CP-${String(e.restricciones.length + 1).padStart(2, '0')}`, perfiles: [a, b], motivo, creada: ahora - 45 * DIA_MS, creadaPor: 'Carga inicial', estado: 'vigente' });
    }
  }

  /** Demo: algunos accesos temporales, para ver por vencer y vencido. */
  private vencimientosDemo(e: EstadoSeg, ahora: number): void {
    const candidatos = e.asignaciones.filter((a) => !a.hasta && !a.regla && !this.perfil(a.perfil)?.privilegiado && this.perfil(a.perfil)?.app !== 'consola');
    const plazos = [6, 12, -3, 40];
    candidatos.slice(-plazos.length).forEach((a, k) => (a.hasta = ahora + plazos[k] * 86_400_000));
  }

  // ---------- Consultas ----------
  perfil(id: string): PerfilCatalogo | undefined {
    return this.catalogo().find((p) => p.id === id);
  }

  /** Accesos vigentes de la persona (los vencidos ya no cuentan). */
  asignacionesDe(sub: string): Asignacion[] {
    const ahora = this.reloj.ahora();
    return this.estado().asignaciones.filter((a) => a.sub === sub && (!a.hasta || a.hasta > ahora));
  }

  esPrivilegiada(sub: string): boolean {
    return this.asignacionesDe(sub).some((a) => this.perfil(a.perfil)?.privilegiado);
  }

  delegacionDe(sub: string): Delegacion | undefined {
    return this.estado().delegaciones.find((d) => d.sub === sub && d.estado === 'vigente' && d.hasta > this.reloj.ahora());
  }

  appsDe(sub: string): { app: string; perfiles: PerfilCatalogo[]; ambitos: string[] }[] {
    const mapa = new Map<string, { app: string; perfiles: PerfilCatalogo[]; ambitos: string[] }>();
    for (const a of this.asignacionesDe(sub)) {
      const p = this.perfil(a.perfil);
      if (!p) continue;
      const x = mapa.get(p.app) ?? { app: p.app, perfiles: [], ambitos: [] };
      x.perfiles.push(p);
      if (!x.ambitos.includes(a.ambito)) x.ambitos.push(a.ambito);
      mapa.set(p.app, x);
    }
    // En el orden que fijó el administrador para los aplicativos.
    const orden = this.idp.clientes().map((c) => c.clientId);
    const pos = (app: string) => (orden.includes(app) ? orden.indexOf(app) : orden.length);
    return [...mapa.values()].sort((a, b) => pos(a.app) - pos(b.app));
  }

  /** Cambia el orden de los aplicativos. Revisa el permiso aunque la pantalla ya lo haya hecho. */
  ordenarAplicativos(ids: string[], actor: Actor): void {
    if (!this.contexto(actor.sub).permisos.has('aplicativos')) {
      this.denegar(actor, 'cambiar el orden de los aplicativos');
      throw new Error('No tienes permiso para ordenar los aplicativos.');
    }
    this.idp.ordenarClientes(ids, actor);
  }

  contexto(sub: string | undefined): ContextoConsola {
    const vacio: ContextoConsola = { rol: null, rolNombre: 'Sin acceso a la consola', permisos: new Set() };
    if (!sub) return vacio;
    const ops = this.opciones(sub, 'consola');
    if (!ops.length) return vacio;
    const op = ops.find((o) => o.clave === this.eleccion(sub, 'consola')) ?? ops[0];
    if (op.perfil === 'p-seg-oficial') return { rol: 'oficial', rolNombre: 'Oficial de seguridad', permisos: new Set(TODOS) };
    if (op.perfil === 'p-seg-admin') return { rol: 'admin', rolNombre: 'Administrador de accesos', permisos: new Set(DEL_ADMIN) };
    const d = this.delegacionDe(sub);
    if (op.delegacion && d) {
      const p = new Set<Permiso>(['consola', 'identidades.ver', 'bitacora', 'reportes']);
      if (d.permisos.crear) {
        p.add('identidades.crear');
        p.add('identidades.importar');
        p.add('identidades.editar');
      }
      if (d.permisos.suspender) p.add('identidades.suspender');
      if (d.permisos.baja) p.add('identidades.baja');
      if (d.permisos.cerrarSesiones) p.add('identidades.sesiones');
      if (d.permisos.asignarAccesos) {
        p.add('accesos.asignar');
        p.add('solicitudes');
        p.add('revisiones.revisar');
      }
      return { rol: 'organizador', rolNombre: `Responsable de accesos · ${d.unidad}`, unidad: d.unidad, delegacion: d, permisos: p };
    }
    return vacio;
  }

  // ---------- Perfil con el que se trabaja (varios perfiles por persona) ----------
  /** Los perfiles con que la persona puede trabajar en un aplicativo (perfil + ámbito). */
  opciones(sub: string, app: string): OpcionPerfil[] {
    const ops: OpcionPerfil[] = this.asignacionesDe(sub).flatMap((a) => {
      const p = this.perfil(a.perfil);
      return p && p.app === app ? [{ clave: a.id, app, perfil: p.id, nombre: p.nombre, ambito: a.ambito, descripcion: p.descripcion, privilegiado: !!p.privilegiado, permisos: p.permisos?.length ?? 0 }] : [];
    });
    if (app === 'consola') {
      const d = this.delegacionDe(sub);
      if (d) ops.push({ clave: `del:${d.id}`, app, perfil: 'organizador', nombre: 'Responsable de accesos', ambito: d.unidad, descripcion: 'Registra a la gente de su unidad y le da los accesos permitidos.', privilegiado: false, permisos: 0, delegacion: true });
      const orden = (o: OpcionPerfil) => (o.perfil === 'p-seg-oficial' ? 0 : o.perfil === 'p-seg-admin' ? 1 : 2);
      ops.sort((x, y) => orden(x) - orden(y));
    }
    return ops;
  }

  /** La elección vale solo mientras siga abierta la sesión en que se hizo. */
  eleccion(sub: string, app: string, sid?: string): string | undefined {
    const e = this.estado().elecciones?.[`${sub}|${app}`];
    if (!e || (sid && e.sid !== sid)) return undefined;
    return this.idp.sesionVigente(e.sid) ? e.clave : undefined;
  }

  opcionActiva(sub: string, app: string, sid?: string): OpcionPerfil | undefined {
    const ops = this.opciones(sub, app);
    const c = this.eleccion(sub, app, sid);
    return ops.find((o) => o.clave === c) ?? (ops.length === 1 ? ops[0] : undefined);
  }

  debeElegir(sub: string, app: string): boolean {
    const ops = this.opciones(sub, app);
    const c = this.eleccion(sub, app);
    return ops.length > 1 && !ops.some((o) => o.clave === c);
  }

  elegir(sub: string, app: string, clave: string, sid: string, actor: Actor): OpcionPerfil | undefined {
    const op = this.opciones(sub, app).find((o) => o.clave === clave);
    if (!op) return undefined;
    const antes = this.opcionActiva(sub, app);
    this.almacen.mutar((e) => (e.elecciones = { ...(e.elecciones ?? {}), [`${sub}|${app}`]: { sid, clave } }));
    const id = this.idp.identidad(sub);
    const donde = app === 'consola' ? 'la consola' : `${this.idp.cliente(app)?.nombre ?? app}`;
    const txt = (o: OpcionPerfil) => `${o.nombre} · ${o.ambito}`;
    this.bitacora.registrar({
      tipo: 'cambio_perfil',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: id?.nombre,
      sujetoSub: sub,
      unidad: id?.unidad,
      aplicativo: app === 'consola' ? undefined : app,
      ip: IP_LOCAL,
      detalle: antes && antes.clave !== op.clave ? `Cambió de perfil en ${donde}: de ${txt(antes)} a ${txt(op)}.` : `Eligió trabajar en ${donde} como ${txt(op)}.`,
      antes: antes && antes.clave !== op.clave ? txt(antes) : '—',
      despues: txt(op),
      resultado: 'ok',
    });
    return op;
  }

  // ---------- Estructura de los aplicativos ----------
  estructura(app: string): ModuloApp[] {
    return this.estado().estructuras?.[app] ?? ESTRUCTURAS_SEMILLA[app] ?? [];
  }

  recurso(app: string, ruta: string): Recurso {
    const [m, o, a] = ruta.split('/');
    const modulo = this.estructura(app).find((x) => x.codigo === m);
    const opcion = modulo?.opciones.find((x) => x.codigo === o);
    const accion = opcion?.acciones.find((x) => x.codigo === a);
    const activo = !!(modulo && opcion && accion) && modulo.estado === 'activo' && opcion.estado === 'activo' && accion.estado === 'activo';
    return { modulo, opcion, accion, activo, texto: accion ? `${modulo!.nombre} › ${opcion!.nombre} › ${accion.nombre}` : ruta };
  }

  personasCon(app: string): Asignacion[] {
    return this.estado().asignaciones.filter((a) => this.perfil(a.perfil)?.app === app);
  }

  /** Un aplicativo de baja solo deja cambiar sus datos: no se le agrega estructura, perfiles ni accesos. */
  deBaja(app: string): boolean {
    return this.idp.cliente(app)?.estado === 'inactivo';
  }
  private exigirActivo(app: string): void {
    if (this.deBaja(app)) throw new Error(`${this.idp.cliente(app)!.nombre} está de baja. Actívalo primero.`);
  }

  guardarEstructura(app: string, mods: ModuloApp[], cambios: string[], actor: Actor): void {
    this.exigirActivo(app);
    const validas = new Set(rutasDe(mods));
    const afectados: string[] = [];
    const perfiles = this.catalogo().filter((p) => p.app === app);
    this.almacen.mutar((e) => {
      e.estructuras = { ...(e.estructuras ?? {}), [app]: mods };
      for (const p of perfiles) {
        const quedan = (p.permisos ?? []).filter((r) => validas.has(r));
        if (quedan.length === (p.permisos ?? []).length) continue;
        afectados.push(p.nombre);
        e.perfilesEditados = { ...(e.perfilesEditados ?? {}), [p.id]: { ...(e.perfilesEditados?.[p.id] ?? {}), permisos: quedan } };
      }
    });
    const nombre = this.idp.cliente(app)?.nombre ?? app;
    this.bitacora.registrar({ tipo: 'estructura', actor: actor.nombre, actorSub: actor.sub, aplicativo: app, ip: IP_LOCAL, detalle: `Actualizó la estructura de ${nombre}: ${cambios.join('; ')}.${afectados.length ? ` Se quitaron los permisos eliminados de: ${afectados.join(', ')}.` : ''}`, resultado: 'ok' });
  }

  /** Crea o edita un perfil con sus permisos. Devuelve el id del perfil. */
  guardarPerfil(d: { id?: string; app: string; nombre: string; descripcion: string; tipos: TipoUsuarioId[]; privilegiado?: boolean; permisos: string[] }, actor: Actor): string {
    this.exigirActivo(d.app);
    const app = this.idp.cliente(d.app)?.nombre ?? d.app;
    if (!d.id) {
      const id = `p-${d.app}-${Math.random().toString(36).slice(2, 7)}`;
      this.almacen.mutar((e) => (e.perfilesExtra = [...(e.perfilesExtra ?? []), { id, app: d.app, nombre: d.nombre, descripcion: d.descripcion, tipos: [...d.tipos], permisos: [...d.permisos] }]));
      this.bitacora.registrar({ tipo: 'estructura', actor: actor.nombre, actorSub: actor.sub, aplicativo: d.app, ip: IP_LOCAL, detalle: `Creó el perfil ${d.nombre} en ${app} con ${d.permisos.length} permisos.`, antes: '—', despues: d.nombre, resultado: 'ok' });
      return id;
    }
    const antes = this.perfil(d.id)!;
    const previos = new Set(antes.permisos ?? []);
    const mas = d.permisos.filter((r) => !previos.has(r)).length;
    const menos = [...previos].filter((r) => !d.permisos.includes(r)).length;
    this.almacen.mutar((e) => (e.perfilesEditados = { ...(e.perfilesEditados ?? {}), [d.id!]: { ...(e.perfilesEditados?.[d.id!] ?? {}), nombre: d.nombre, descripcion: d.descripcion, tipos: [...d.tipos], permisos: [...d.permisos] } }));
    const personas = new Set(this.estado().asignaciones.filter((a) => a.perfil === d.id).map((a) => a.sub)).size;
    this.bitacora.registrar({ tipo: 'estructura', actor: actor.nombre, actorSub: actor.sub, aplicativo: d.app, ip: IP_LOCAL, detalle: `Editó el perfil ${d.nombre} en ${app}: ${mas} permisos más y ${menos} menos. Aplica de inmediato a ${personas} ${personas === 1 ? 'persona' : 'personas'}.`, antes: `${previos.size} permisos`, despues: `${d.permisos.length} permisos`, resultado: 'ok' });
    return d.id;
  }

  /** Evaluador de autorización: ¿esta persona puede hacer esta acción? Usa todos sus perfiles. */
  evaluar(sub: string, app: string, ruta: string, actor: Actor): Evaluacion {
    const pasos: PasoDecision[] = [];
    const fin = (permitido: boolean, otorgan: string[] = []): Evaluacion => {
      const id = this.idp.identidad(sub);
      this.bitacora.registrar({ tipo: 'autorizacion', actor: actor.nombre, actorSub: actor.sub, sujeto: id?.nombre, sujetoSub: sub, unidad: id?.unidad, aplicativo: app, ip: IP_LOCAL, detalle: `Evaluó si puede ${this.recurso(app, ruta).texto}: ${permitido ? 'PERMITIDO' : 'DENEGADO'}.`, resultado: permitido ? 'ok' : 'denegado' });
      return { permitido, pasos, otorgan };
    };
    const id = this.idp.identidad(sub);
    const activa = !!id && id.estado === 'activa' && !id.bloqueada;
    pasos.push({ n: 1, texto: activa ? 'Cuenta activa.' : 'La cuenta no está activa.', ok: activa });
    if (!activa) return fin(false);
    const cli = this.idp.cliente(app);
    const appOk = !!cli && cli.estado === 'activo';
    pasos.push({ n: 2, texto: appOk ? `Aplicativo ${cli!.nombre} activo.` : 'El aplicativo está desactivado.', ok: appOk });
    if (!appOk) return fin(false);
    const r = this.recurso(app, ruta);
    pasos.push({ n: 3, texto: r.activo ? `Acción ${r.texto} activa en el catálogo.` : `La acción ${r.texto} no existe o está inactiva.`, ok: r.activo });
    if (!r.activo) return fin(false);
    const ops = this.opciones(sub, app);
    pasos.push({ n: 4, texto: ops.length ? `Tiene ${ops.length} ${ops.length === 1 ? 'perfil' : 'perfiles'} en el aplicativo.` : 'No tiene perfiles en este aplicativo.', ok: ops.length > 0 });
    if (!ops.length) return fin(false);
    const otorgan = ops.filter((o) => this.perfil(o.perfil)?.permisos?.includes(ruta)).map((o) => `${o.nombre} · ${o.ambito}`);
    pasos.push({ n: 5, texto: otorgan.length ? `Lo otorga: ${otorgan.join(', ')}.` : 'Ninguno de sus perfiles incluye esta acción.', ok: otorgan.length > 0 });
    return fin(otorgan.length > 0, otorgan);
  }

  /** Alcance del organizador: su unidad, los tipos que le delegaron y nunca cuentas privilegiadas ni otros responsables de accesos. */
  alcanza(actorSub: string, objetivo: Identidad): boolean {
    const c = this.contexto(actorSub);
    if (c.rol === 'oficial' || c.rol === 'admin') return true;
    if (c.rol !== 'organizador' || !c.delegacion) return false;
    return objetivo.unidad === c.delegacion.unidad && c.delegacion.tipos.includes(objetivo.tipo) && !this.esPrivilegiada(objetivo.sub) && !this.delegacionDe(objetivo.sub) && objetivo.sub !== actorSub;
  }

  /** ¿La delegación permite dar este perfil? Nunca privilegiados; solo sus aplicativos y, si en ese aplicativo se eligieron perfiles, solo esos. */
  delegable(d: Delegacion | undefined, perfilId: string): boolean {
    const p = this.perfil(perfilId);
    if (!d || !p || p.privilegiado || !d.apps.includes(p.app)) return false;
    const delApp = (d.perfiles ?? []).filter((x) => this.perfil(x)?.app === p.app);
    return !delApp.length || delApp.includes(p.id);
  }

  /** Perfiles que una delegación permite dar, agrupables por aplicativo. */
  perfilesDelegables(d: Delegacion | undefined): PerfilCatalogo[] {
    return d ? this.catalogo().filter((p) => this.delegable(d, p.id)) : [];
  }

  puede(actorSub: string, permiso: Permiso, objetivo?: Identidad): boolean {
    const c = this.contexto(actorSub);
    if (!c.permisos.has(permiso)) return false;
    if (objetivo && !this.alcanza(actorSub, objetivo)) return false;
    if (objetivo && objetivo.sub === actorSub && permiso !== 'identidades.ver') return false;
    // Cambiar el correo, reiniciar la contraseña o reactivar una cuenta con permisos altos permitiría quedarse con ella: solo el oficial.
    if (objetivo && (permiso === 'identidades.editar' || permiso === 'identidades.clave' || permiso === 'identidades.reactivar') && this.esPrivilegiada(objetivo.sub) && c.rol !== 'oficial') return false;
    return true;
  }

  visiblesPara(actorSub: string): Identidad[] {
    const c = this.contexto(actorSub);
    if (c.rol === 'organizador') return this.idp.identidades().filter((i) => i.unidad === c.unidad);
    if (c.rol) return this.idp.identidades();
    return [];
  }

  /** Quienes aprueban las altas pedidas por responsables de accesos. */
  aprobadores(): string[] {
    return [...new Set(this.estado().asignaciones.filter((a) => a.perfil === 'p-seg-oficial' || a.perfil === 'p-seg-admin').map((a) => a.sub))];
  }

  /** Registra en la bitácora un intento que la autorización rechazó. */
  denegar(actor: Actor, que: string, sujeto?: Identidad): void {
    this.bitacora.registrar({ tipo: 'acceso_denegado', actor: actor.nombre, actorSub: actor.sub, sujeto: sujeto?.nombre, sujetoSub: sujeto?.sub, unidad: sujeto?.unidad, ip: IP_LOCAL, detalle: `Acción negada por falta de permiso o de alcance: ${que}.`, resultado: 'denegado' });
  }

  // ---------- API protegida por la credencial ----------
  private async validar(token: string, audiencia = AUDIENCIA_API): Promise<{ ok: true; carga: Record<string, unknown> } | { ok: false; motivo: string }> {
    const dec = decodificarJwt(token);
    if (!dec) return { ok: false, motivo: 'La credencial no tiene formato JWT.' };
    if (!this.jwksCache.length || !this.jwksCache.some((k) => k.kid === dec.cabecera['kid'])) this.jwksCache = this.idp.jwks().keys; // solo se pide el JWKS si la clave es nueva
    const firma = await verificarFirmaJwt(token, this.jwksCache);
    if (!firma.ok) return { ok: false, motivo: firma.motivo ?? 'Firma inválida.' };
    const c = dec.carga;
    if (c['iss'] !== EMISOR) return { ok: false, motivo: 'El emisor no es el idp del SGI-PAE.' };
    const aud = Array.isArray(c['aud']) ? (c['aud'] as string[]) : [String(c['aud'])];
    if (!aud.includes(audiencia)) return { ok: false, motivo: `La credencial no es para ${audiencia}.` };
    if (Number(c['exp']) * 1000 <= this.reloj.ahora()) return { ok: false, motivo: 'La credencial venció.' };
    if (c['sid'] && !this.idp.sesionVigente(String(c['sid']))) return { ok: false, motivo: 'La sesión de la credencial fue cerrada o anulada (lista de anulaciones del idp).' };
    return { ok: true, carga: c };
  }

  private rechazo(motivo: string, token: string): { status: 401; cuerpo: { error: string; error_description: string } } {
    const sub = String(decodificarJwt(token)?.carga['sub'] ?? '');
    const id = sub ? this.idp.identidad(sub) : undefined;
    this.bitacora.registrar({ tipo: 'credencial_rechazada', actor: id?.nombre ?? '(desconocido)', actorSub: id?.sub, sujeto: id?.nombre, sujetoSub: id?.sub, unidad: id?.unidad, ip: IP_LOCAL, detalle: `seg-api respondió 401: ${motivo}`, resultado: 'denegado' });
    return { status: 401, cuerpo: { error: 'invalid_token', error_description: motivo } };
  }

  /** GET /autorizacion/mi-contexto: los perfiles vigentes con su ámbito. No viajan en la credencial. */
  async miContexto(token: string): Promise<RespuestaApi<MiContexto>> {
    const v = await this.validar(token);
    if (!v.ok) return this.rechazo(v.motivo, token);
    const sub = String(v.carga['sub']);
    const c = this.contexto(sub);
    return {
      status: 200,
      cuerpo: {
        sub,
        tipo_usuario: String(v.carga['tipo_usuario']),
        aplicativos: this.appsDe(sub)
          .filter((a) => a.app !== 'consola')
          .map((a) => ({
            client_id: a.app,
            perfil_activo: this.opcionActiva(sub, a.app, String(v.carga['sid'] ?? ''))?.clave ?? null,
            perfiles: this.asignacionesDe(sub)
              .filter((x) => this.perfil(x.perfil)?.app === a.app)
              .map((x) => ({ asignacion: x.id, codigo: x.perfil, nombre: this.perfil(x.perfil)?.nombre ?? x.perfil, ambito: x.ambito, permisos: this.perfil(x.perfil)?.permisos ?? [] })),
          })),
        consola: { rol: c.rol, unidad: c.unidad },
        generado: new Date(this.reloj.ahora()).toISOString(),
      },
    };
  }

  /** POST /autorizacion/decidir: el aplicativo pregunta si la persona puede hacer una acción con el perfil que eligió. */
  async decidir(token: string, app: string, ruta?: string): Promise<{ permitido: boolean; pasos: PasoDecision[]; status: number }> {
    const pasos: PasoDecision[] = [];
    const v = await this.validar(token);
    pasos.push({ n: 1, texto: v.ok ? 'Credencial válida: firma, emisor, audiencia, vencimiento y sesión.' : `Credencial rechazada: ${v.motivo}`, ok: v.ok });
    if (!v.ok) {
      this.rechazo(v.motivo, token);
      return { permitido: false, pasos, status: 401 };
    }
    const sub = String(v.carga['sub']);
    const sid = String(v.carga['sid'] ?? '');
    const id = this.idp.identidad(sub);
    const activa = !!id && id.estado === 'activa' && !id.bloqueada;
    pasos.push({ n: 2, texto: activa ? 'Cuenta activa.' : 'La cuenta no está activa.', ok: activa });
    if (!activa || !id) return { permitido: false, pasos, status: 403 };
    const pol = this.idp.politica(id.tipo);
    const amr = (v.carga['amr'] as string[]) ?? [];
    const factorOk = !exigeFactor(pol) || amr.includes('otp');
    pasos.push({ n: 3, texto: factorOk ? `Doble factor conforme a la política (amr: ${amr.join(' + ')}).` : 'La política exige doble factor y esta sesión entró sin él.', ok: factorOk });
    if (!factorOk) return { permitido: false, pasos, status: 403 };
    const op = this.opcionActiva(sub, app, sid);
    const varios = this.opciones(sub, app).length;
    pasos.push({ n: 4, texto: op ? `Trabaja como ${op.nombre} en ${op.ambito}.` : varios ? 'Tiene varios perfiles y aún no eligió con cuál trabajar.' : 'No tiene ningún perfil vigente en este aplicativo.', ok: !!op });
    if (!op) return { permitido: false, pasos, status: 403 };
    if (!ruta) return { permitido: true, pasos, status: 200 };
    const r = this.recurso(app, ruta);
    pasos.push({ n: 5, texto: r.activo ? `${r.texto} está activa.` : `${r.texto} no existe o está inactiva.`, ok: r.activo });
    const incluye = r.activo && !!this.perfil(op.perfil)?.permisos?.includes(ruta);
    const otro = !incluye && r.activo ? this.opciones(sub, app).find((o) => o.clave !== op.clave && this.perfil(o.perfil)?.permisos?.includes(ruta)) : undefined;
    if (r.activo) pasos.push({ n: 6, texto: incluye ? `Su perfil ${op.nombre} la incluye.` : `Su perfil ${op.nombre} no la incluye.${otro ? ` Sí la tiene como ${otro.nombre} · ${otro.ambito}: puede volver a entrar con ese perfil.` : ''}`, ok: incluye });
    this.bitacora.registrar({ tipo: 'autorizacion', actor: id.nombre, actorSub: sub, sujeto: id.nombre, sujetoSub: sub, unidad: id.unidad, aplicativo: app, ip: IP_LOCAL, detalle: `Intentó ${r.texto} como ${op.nombre} · ${op.ambito}: ${incluye ? 'PERMITIDO' : 'DENEGADO'}.`, resultado: incluye ? 'ok' : 'denegado' });
    return { permitido: incluye, pasos, status: incluye ? 200 : 403 };
  }

  /** PUT /autorizacion/perfil-activo: el aplicativo guarda con qué perfil trabaja la persona. */
  async elegirConToken(token: string, app: string, clave: string): Promise<boolean> {
    const v = await this.validar(token);
    if (!v.ok) {
      this.rechazo(v.motivo, token);
      return false;
    }
    const sub = String(v.carga['sub']);
    const id = this.idp.identidad(sub);
    return !!this.elegir(sub, app, clave, String(v.carga['sid'] ?? ''), { nombre: id?.nombre ?? sub, sub });
  }

  // ---------- Administración del seg-api ----------
  /** Crea los perfiles de un aplicativo recién registrado. */
  agregarPerfiles(app: string, nombres: string[], tipos: TipoUsuarioId[]): PerfilCatalogo[] {
    this.exigirActivo(app);
    const nuevos = nombres.map((n, k) => ({ id: `p-${app}-${k + 1}-${Math.random().toString(36).slice(2, 5)}`, app, nombre: n, descripcion: `Perfil de ${n.toLowerCase()} en el aplicativo.`, tipos: [...tipos] }));
    this.almacen.mutar((e) => (e.perfilesExtra = [...(e.perfilesExtra ?? []), ...nuevos]));
    return nuevos;
  }

  asignar(sub: string, perfil: string, ambito: string, actor: Actor, extra: { regla?: string; hasta?: number; origen?: OrigenAcceso; solicitud?: string; reemplazo?: Asignacion['reemplazo'] } = {}): string {
    const id = this.idp.identidad(sub)!;
    const p = this.perfil(perfil)!;
    this.exigirActivo(p.app);
    // Las combinaciones prohibidas prevalecen sobre cualquier acceso, venga de donde venga.
    const choque = this.combinacionProhibida(sub, perfil);
    if (choque) {
      this.bitacora.registrar({ tipo: 'restriccion', actor: actor.nombre, actorSub: actor.sub, sujeto: id.nombre, sujetoSub: sub, unidad: id.unidad, aplicativo: p.app, ip: IP_LOCAL, detalle: `Se negó darle el perfil ${p.nombre}: ${this.textoCombinacion(choque)}`, resultado: 'denegado' });
      throw new Error(this.textoCombinacion(choque));
    }
    const n = this.estado().asignaciones.length + 1;
    const aid = `A-${String(n).padStart(3, '0')}-${Math.random().toString(36).slice(2, 6)}`;
    const origen: OrigenAcceso = extra.origen ?? (extra.regla ? 'grupo' : 'directo');
    this.almacen.mutar((e) => e.asignaciones.push({ id: aid, sub, perfil, ambito, desde: this.reloj.ahora(), otorgadoPor: actor.nombre, origen, ...(extra.regla ? { regla: extra.regla } : {}), ...(extra.hasta ? { hasta: extra.hasta } : {}), ...(extra.solicitud ? { solicitud: extra.solicitud } : {}), ...(extra.reemplazo ? { reemplazo: extra.reemplazo } : {}) }));
    if (p.privilegiado) this.idp.fijarExigeAutenticador(sub, true);
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    const fin = extra.hasta ? ` Vence el ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(extra.hasta)}.` : '';
    const regla = origen === 'cargo' ? ` Le llegó por su cargo (${id.cargo}).` : extra.regla ? ` Le llegó por su grupo (${extra.regla}).` : extra.reemplazo ? ` Reemplaza temporalmente a ${this.idp.identidad(extra.reemplazo.titular)?.nombre ?? 'su titular'}.` : '';
    this.bitacora.registrar({ tipo: 'acceso_perfil', actor: actor.nombre + como, actorSub: actor.sub, sujeto: id.nombre, sujetoSub: sub, unidad: id.unidad, aplicativo: p.app, ip: IP_LOCAL, detalle: `Le dio el perfil ${p.nombre} en ${ambito}.${fin}${regla}${p.privilegiado ? ' Es un perfil del sistema de seguridad: desde ahora se le exige aplicación autenticadora.' : ''}`, antes: '—', despues: p.nombre, resultado: 'ok' });
    return aid;
  }

  // ---------- Origen de cada acceso ----------
  /** Cómo llegó un acceso, para mostrarlo junto a persona, cargo, perfil, sistema, ámbito y vigencia. */
  origenDe(a: Asignacion): { tipo: OrigenAcceso; texto: string; detalle: string } {
    if (a.reemplazo) return { tipo: 'reemplazo', texto: 'Reemplazo', detalle: `de ${this.idp.identidad(a.reemplazo.titular)?.nombre ?? 'su titular'}` };
    const r = a.regla ? this.regla(a.regla) : undefined;
    if (r?.cargos?.length || a.origen === 'cargo') return { tipo: 'cargo', texto: 'Por cargo', detalle: r?.cargos?.join(', ') ?? this.idp.identidad(a.sub)?.cargo ?? '' };
    if (a.regla) return { tipo: 'grupo', texto: 'Por grupo', detalle: `Acceso a un grupo ${a.regla}` };
    const s = a.solicitud ? this.solicitud(a.solicitud) : this.estado().solicitudes?.find((x) => x.asignacion === a.id);
    if (s) return { tipo: 'solicitud', texto: 'Por solicitud', detalle: `${s.id} · aprobó ${s.decididaPor ?? a.otorgadoPor}` };
    return { tipo: 'directo', texto: a.otorgadoPor === 'Carga inicial' ? 'Carga inicial' : 'Asignación directa', detalle: `por ${a.otorgadoPor}` };
  }

  // ---------- Controles: combinaciones prohibidas ----------
  readonly restriccionesVigentes = computed(() => this.restricciones().filter((r) => r.estado === 'vigente'));

  /** Si darle este perfil choca con uno que ya tiene (o con los perfiles dados en tiene): la regla y el otro perfil. */
  combinacionProhibida(sub: string, perfil: string, tiene?: string[]): { restriccion: Restriccion; otro: string } | null {
    const suyos = tiene ?? this.asignacionesDe(sub).map((a) => a.perfil);
    for (const r of this.restriccionesVigentes()) {
      const [x, y] = r.perfiles;
      const otro = perfil === x ? y : perfil === y ? x : null;
      if (otro && suyos.includes(otro)) return { restriccion: r, otro };
    }
    return null;
  }
  /** Entre varios perfiles elegidos a la vez: el primer par prohibido. */
  choqueEntre(perfiles: string[]): { restriccion: Restriccion; otro: string } | null {
    for (const r of this.restriccionesVigentes()) if (perfiles.includes(r.perfiles[0]) && perfiles.includes(r.perfiles[1])) return { restriccion: r, otro: r.perfiles[0] };
    return null;
  }
  textoCombinacion(c: { restriccion: Restriccion; otro: string }): string {
    const pedido = c.restriccion.perfiles.find((p) => p !== c.otro) ?? c.otro;
    return `Combinación prohibida (${c.restriccion.id}): nadie puede tener a la vez ${this.perfil(c.otro)?.nombre ?? c.otro} y ${this.perfil(pedido)?.nombre ?? pedido}. ${c.restriccion.motivo}`;
  }
  /** Personas que hoy tienen los dos perfiles de una regla vigente (accesos dados antes de la regla). */
  casosPorCorregir(): { sub: string; restriccion: Restriccion; accesos: Asignacion[] }[] {
    const l: { sub: string; restriccion: Restriccion; accesos: Asignacion[] }[] = [];
    const vigentes = this.accesosConEstado().filter((a) => a.vigencia !== 'vencido');
    for (const r of this.restriccionesVigentes()) {
      const por = new Map<string, Asignacion[]>();
      for (const a of vigentes) if (r.perfiles.includes(a.perfil)) por.set(a.sub, [...(por.get(a.sub) ?? []), a]);
      for (const [sub, accesos] of por) if (r.perfiles.every((p) => accesos.some((a) => a.perfil === p))) l.push({ sub, restriccion: r, accesos });
    }
    return l;
  }
  personasConAmbos(a: string, b: string): string[] {
    const subs = new Set(this.accesosConEstado().filter((x) => x.vigencia !== 'vencido' && x.perfil === a).map((x) => x.sub));
    return [...new Set(this.accesosConEstado().filter((x) => x.vigencia !== 'vencido' && x.perfil === b && subs.has(x.sub)).map((x) => x.sub))];
  }
  problemaRestriccion(a: string, b: string, motivo?: string): string | null {
    if (!a || !b) return 'Elige los dos perfiles.';
    if (!this.perfil(a) || !this.perfil(b)) return 'Uno de los perfiles ya no existe.';
    if (a === b) return 'Elige dos perfiles distintos.';
    const ya = this.restriccionesVigentes().find((r) => r.perfiles.includes(a) && r.perfiles.includes(b));
    if (ya) return `Esa combinación ya está prohibida (${ya.id}).`;
    if (motivo !== undefined && motivo.trim().length < 10) return 'Explica el motivo (al menos 10 caracteres).';
    return null;
  }
  private oficiales(): string[] {
    return [...new Set(this.estado().asignaciones.filter((x) => x.perfil === 'p-seg-oficial').map((x) => x.sub))];
  }
  crearRestriccion(d: { a: string; b: string; motivo: string }, actor: Actor): { restriccion: Restriccion; casos: number } {
    if (!this.contexto(actor.sub).permisos.has('restricciones')) throw new Error('Solo el oficial de seguridad define combinaciones prohibidas.');
    const problema = this.problemaRestriccion(d.a, d.b, d.motivo);
    if (problema) throw new Error(problema);
    const r: Restriccion = { id: `CP-${String((this.estado().restricciones?.length ?? 0) + 1).padStart(2, '0')}`, perfiles: [d.a, d.b], motivo: d.motivo.trim(), creada: this.reloj.ahora(), creadaPor: actor.nombre, estado: 'vigente' };
    this.almacen.mutar((e) => (e.restricciones = [...(e.restricciones ?? []), r]));
    const casos = this.personasConAmbos(d.a, d.b);
    const pa = this.perfil(d.a)!;
    const pb = this.perfil(d.b)!;
    this.bitacora.registrar({ tipo: 'restriccion', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Prohibió tener a la vez ${pa.nombre} y ${pb.nombre} (${r.id}). Motivo: ${r.motivo}${casos.length ? ` Hoy ${casos.length} ${casos.length === 1 ? 'persona tiene' : 'personas tienen'} los dos: quedan por corregir.` : ''}`, antes: '—', despues: 'vigente', resultado: 'ok' });
    if (casos.length) this.avisarEvento('conflicto', this.oficiales(), `${casos.length} ${casos.length === 1 ? 'persona tiene' : 'personas tienen'} una combinación prohibida`, `${pa.nombre} y ${pb.nombre} (${r.id}). Revisa los casos por corregir.`, 'aviso', '/admin/restricciones');
    return { restriccion: r, casos: casos.length };
  }
  retirarRestriccion(id: string, motivo: string, actor: Actor): void {
    const r = this.restricciones().find((x) => x.id === id);
    if (!r || r.estado !== 'vigente') throw new Error('Esa regla ya no está vigente.');
    if (!this.contexto(actor.sub).permisos.has('restricciones')) throw new Error('Solo el oficial de seguridad retira combinaciones prohibidas.');
    this.almacen.mutar((e) => Object.assign(e.restricciones!.find((x) => x.id === id)!, { estado: 'retirada', retirada: this.reloj.ahora(), retiradaPor: actor.nombre }));
    this.bitacora.registrar({ tipo: 'restriccion', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Retiró la combinación prohibida ${id} (${r.perfiles.map((p) => this.perfil(p)?.nombre ?? p).join(' y ')}). Motivo: ${motivo}`, antes: 'vigente', despues: 'retirada', resultado: 'ok' });
  }

  // ---------- Perfiles por cargo ----------
  readonly reglasCargo = computed(() => this.reglas().filter((r) => r.cargos?.length));
  /** Cargos que existen (en las personas o en los perfiles por cargo), con cuántas personas y perfiles tienen. */
  cargos(): { cargo: string; personas: number; perfiles: number }[] {
    const m = new Map<string, { personas: number; perfiles: number }>();
    for (const i of this.idp.identidades()) if (i.estado !== 'baja' && i.cargo) m.set(i.cargo, { personas: (m.get(i.cargo)?.personas ?? 0) + 1, perfiles: 0 });
    for (const r of this.reglasCargo().filter((x) => x.estado === 'vigente'))
      for (const c of r.cargos!) m.set(c, { personas: m.get(c)?.personas ?? 0, perfiles: (m.get(c)?.perfiles ?? 0) + 1 });
    return [...m].map(([cargo, v]) => ({ cargo, ...v })).sort((a, b) => a.cargo.localeCompare(b.cargo, 'es'));
  }
  personasConCargo(cargo: string): Identidad[] {
    return this.idp.identidades().filter((i) => i.estado !== 'baja' && i.cargo === cargo);
  }
  problemaPerfilCargo(d: { cargo: string; perfil: string; ambito: string }): string | null {
    const cargo = d.cargo.trim();
    if (cargo.length < 3) return 'Elige o escribe el cargo.';
    const p = this.perfil(d.perfil);
    if (!p) return 'Elige el perfil.';
    if (p.privilegiado) return 'Los perfiles del sistema de seguridad se dan uno por uno, no por cargo.';
    if (this.deBaja(p.app)) return `${this.idp.cliente(p.app)!.nombre} está de baja.`;
    if (!d.ambito) return 'Elige el ámbito.';
    if (d.ambito !== 'propia' && !this.ambitos().includes(d.ambito)) return 'Ese ámbito no existe.';
    const delCargo = this.reglasCargo().filter((r) => r.estado === 'vigente' && r.cargos!.includes(cargo));
    if (delCargo.some((r) => r.perfil === d.perfil && r.ambito === d.ambito)) return `Este cargo ya recibe ${p.nombre} con ese ámbito.`;
    const c = this.combinacionProhibida('', d.perfil, delCargo.map((r) => r.perfil));
    if (c) return `Choca con ${this.perfil(c.otro)?.nombre ?? c.otro}, que este cargo ya recibe. ${c.restriccion.motivo}`;
    return null;
  }
  darPerfilACargo(d: { cargo: string; perfil: string; ambito: string; motivo: string; actuales: boolean }, actor: Actor): { regla: string; dados: number; omitidos: number } {
    if (!this.contexto(actor.sub).permisos.has('cargos')) throw new Error('No tienes permiso para definir perfiles por cargo.');
    const problema = this.problemaPerfilCargo(d);
    if (problema) throw new Error(problema);
    if (d.motivo.trim().length < 10) throw new Error('Explica el motivo (al menos 10 caracteres).');
    const cargo = d.cargo.trim();
    const p = this.perfil(d.perfil)!;
    const id = `R-${String((this.estado().reglas ?? []).length + 1).padStart(2, '0')}`;
    const r: ReglaAcceso = { id, perfil: d.perfil, tipos: [], unidades: [], cargos: [cargo], ambito: d.ambito, automatica: true, motivo: d.motivo.trim(), creada: this.reloj.ahora(), creadaPor: actor.nombre, estado: 'vigente' };
    this.almacen.mutar((e) => (e.reglas = [...(e.reglas ?? []), r]));
    let dados = 0;
    let omitidos = 0;
    if (d.actuales) {
      const subs = this.personasConCargo(cargo).filter((i) => i.estado === 'activa').map((i) => i.sub);
      for (const x of this.revisarDestinos(d.perfil, subs, d.ambito, actor.sub)) {
        if (x.estado === 'dar') {
          this.asignar(x.sub, d.perfil, x.ambito, actor, { regla: id, origen: 'cargo' });
          dados++;
        } else if (x.estado === 'no') omitidos++;
      }
    }
    this.bitacora.registrar({ tipo: 'regla_acceso', actor: actor.nombre, actorSub: actor.sub, aplicativo: p.app, ip: IP_LOCAL, detalle: `Perfil por cargo ${id}: quien sea ${cargo} recibe ${p.nombre} en ${d.ambito === 'propia' ? 'su unidad' : d.ambito}. ${d.actuales ? `Se dio a ${dados} ${dados === 1 ? 'persona' : 'personas'} que ya tenían el cargo.` : 'Solo para quienes lleguen después.'} Motivo: ${r.motivo}`, antes: '—', despues: 'vigente', resultado: 'ok' });
    return { regla: id, dados, omitidos };
  }

  // ---------- Delegaciones temporales (reemplazos por vacaciones o licencia) ----------
  readonly maxDiasReemplazo = 90;
  reemplazos(): (Asignacion & { vigencia: 'vigente' | 'por_vencer' | 'vencido' })[] {
    return this.accesosConEstado().filter((a) => a.reemplazo);
  }
  /** Accesos que una persona puede prestar: los suyos propios, vigentes y que no sean del sistema de seguridad. */
  prestables(sub: string): Asignacion[] {
    return this.asignacionesDe(sub).filter((a) => !a.reemplazo && !this.perfil(a.perfil)?.privilegiado && this.perfil(a.perfil)?.app !== 'consola');
  }
  revisarPrestamo(titular: string, suplente: string, aids: string[]): { aid: string; estado: 'dar' | 'ya' | 'no'; motivo?: string }[] {
    const i = this.idp.identidad(suplente);
    const tiene = this.asignacionesDe(suplente).map((a) => a.perfil);
    const nuevos: string[] = [];
    return aids.map((aid) => {
      const a = this.asignacion(aid);
      const p = a ? this.perfil(a.perfil) : undefined;
      if (!a || !p || a.sub !== titular) return { aid, estado: 'no' as const, motivo: 'No es un acceso del titular' };
      if (this.deBaja(p.app)) return { aid, estado: 'no' as const, motivo: 'Aplicativo de baja' };
      if (!i) return { aid, estado: 'no' as const, motivo: 'Elige quién lo reemplaza' };
      if (!p.tipos.includes(i.tipo)) return { aid, estado: 'no' as const, motivo: `El perfil no es para ${nombreTipo(i.tipo).toLowerCase()}` };
      if (this.asignacionesDe(suplente).some((x) => x.perfil === a.perfil && x.ambito === a.ambito)) return { aid, estado: 'ya' as const, motivo: 'Ya lo tiene' };
      const c = this.combinacionProhibida(suplente, a.perfil, [...tiene, ...nuevos]);
      if (c) return { aid, estado: 'no' as const, motivo: `Combinación prohibida con ${this.perfil(c.otro)?.nombre ?? c.otro}` };
      nuevos.push(a.perfil);
      return { aid, estado: 'dar' as const };
    });
  }
  problemaReemplazo(d: { titular: string; suplente: string; aids: string[]; hasta: number | null; motivo?: string }): string | null {
    const ahora = this.reloj.ahora();
    if (!d.titular) return 'Elige a quién se reemplaza.';
    const t = this.idp.identidad(d.titular);
    if (!t || t.estado === 'baja') return 'El titular ya no está en el sistema.';
    if (!d.aids.length) return 'Elige al menos un acceso para prestar.';
    if (!d.suplente) return 'Elige quién lo reemplaza.';
    if (d.suplente === d.titular) return 'El reemplazo debe ser otra persona.';
    const s = this.idp.identidad(d.suplente);
    if (!s || s.estado !== 'activa') return 'Quien reemplaza debe tener la cuenta activa.';
    if (!d.hasta || d.hasta <= ahora) return 'Elige hasta cuándo (una fecha futura).';
    if (d.hasta > ahora + (this.maxDiasReemplazo + 1) * DIA_MS) return `Un reemplazo dura como máximo ${this.maxDiasReemplazo} días.`;
    const corto = d.aids.map((x) => this.asignacion(x)).find((a) => a?.hasta && a.hasta < d.hasta!);
    if (corto?.hasta) return `No puede durar más que el acceso del titular, que vence el ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(corto.hasta)}.`;
    if (!this.revisarPrestamo(d.titular, d.suplente, d.aids).some((x) => x.estado === 'dar')) return 'Ninguno de los accesos elegidos se puede prestar a esta persona.';
    if (d.motivo !== undefined && d.motivo.trim().length < 10) return 'Explica el motivo (al menos 10 caracteres).';
    return null;
  }
  crearReemplazo(d: { titular: string; suplente: string; aids: string[]; hasta: number; motivo: string }, actor: Actor): number {
    if (!this.contexto(actor.sub).permisos.has('reemplazos')) throw new Error('No tienes permiso para delegar accesos.');
    if (actor.sub === d.suplente) throw new Error('No puedes delegarte accesos a ti: lo hace otro administrador.');
    const problema = this.problemaReemplazo(d);
    if (problema) throw new Error(problema);
    const t = this.idp.identidad(d.titular)!;
    const s = this.idp.identidad(d.suplente)!;
    const dar = this.revisarPrestamo(d.titular, d.suplente, d.aids).filter((x) => x.estado === 'dar');
    for (const x of dar) {
      const a = this.asignacion(x.aid)!;
      this.asignar(d.suplente, a.perfil, a.ambito, actor, { hasta: d.hasta, origen: 'reemplazo', reemplazo: { aid: a.id, titular: d.titular, motivo: d.motivo.trim() } });
    }
    const f = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(d.hasta);
    const lista = dar.map((x) => this.perfil(this.asignacion(x.aid)!.perfil)?.nombre).join(', ');
    this.bitacora.registrar({ tipo: 'reemplazo', actor: actor.nombre, actorSub: actor.sub, sujeto: s.nombre, sujetoSub: s.sub, unidad: s.unidad, ip: IP_LOCAL, detalle: `${s.nombre} reemplaza a ${t.nombre} hasta el ${f}. Recibe prestado: ${lista}. Motivo: ${d.motivo.trim()}`, antes: '—', despues: `hasta ${f}`, resultado: 'ok' });
    this.avisarEvento('reemplazo', [d.suplente], `Reemplazas a ${t.nombre} hasta el ${f}`, `Tienes prestado: ${lista}. Vence solo en esa fecha.`, 'info', '/sistemas');
    this.avisarEvento('reemplazo', [d.titular], `${s.nombre} te reemplaza hasta el ${f}`, `Le prestamos: ${lista}. Tú conservas tus accesos.`, 'info', '/sistemas');
    return dar.length;
  }

  // ---------- Notificaciones ----------
  canal(ev: EventoAviso): CanalAviso {
    return this.estado().avisos?.[ev] ?? EVENTOS_AVISO.find((e) => e.id === ev)!.fabrica;
  }
  guardarAvisos(cfg: Record<EventoAviso, CanalAviso>, actor: Actor): number {
    if (!this.contexto(actor.sub).permisos.has('notificaciones')) throw new Error('No tienes permiso para cambiar las notificaciones.');
    const si = (b: boolean) => (b ? 'sí' : 'no');
    const cambios = EVENTOS_AVISO.filter((e) => this.canal(e.id).sistema !== cfg[e.id].sistema || this.canal(e.id).correo !== cfg[e.id].correo);
    if (!cambios.length) return 0;
    this.almacen.mutar((e) => (e.avisos = Object.fromEntries(EVENTOS_AVISO.map((x) => [x.id, { ...cfg[x.id] }]))));
    this.bitacora.registrar({ tipo: 'notificaciones', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Cambió las notificaciones. ${cambios.map((e) => `${e.nombre}: en el sistema ${si(cfg[e.id].sistema)}, por correo ${si(cfg[e.id].correo)}`).join('. ')}.`, resultado: 'ok' });
    return cambios.length;
  }
  /** Avisa por los canales que estén encendidos para ese evento. */
  avisarEvento(ev: EventoAviso, subs: string[], titulo: string, texto: string, tono: Tono = 'info', enlace?: string): void {
    const c = this.canal(ev);
    for (const sub of subs) {
      if (c.sistema) this.notif.avisar(sub, titulo, texto, tono, enlace);
      const i = this.idp.identidad(sub);
      if (c.correo && i) this.buzon.enviar({ para: i.correo, asunto: titulo, cuerpo: `Hola, ${i.nombre}.\n\n${texto}\n\nIngresa al SGI-PAE para verlo.` });
    }
  }

  // ---------- Unidades ----------
  unidad(nombre: string): Unidad | undefined {
    return this.unidades().find((u) => u.nombre === nombre);
  }
  unidadPorId(id: string): Unidad | undefined {
    return this.unidades().find((u) => u.id === id);
  }
  /** Lo que depende de una unidad: personas, accesos con ese ámbito, responsables de accesos y unidades que le pertenecen. */
  usoDe(nombre: string): { personas: number; accesos: number; organizadores: string[]; hijas: number } {
    const ahora = this.reloj.ahora();
    return {
      personas: this.idp.identidades().filter((i) => i.unidad === nombre && i.estado !== 'baja').length,
      accesos: this.estado().asignaciones.filter((a) => a.ambito === nombre).length,
      organizadores: this.estado().delegaciones.filter((d) => d.unidad === nombre && d.estado === 'vigente' && d.hasta > ahora).map((d) => d.sub),
      hijas: this.unidades().filter((u) => u.padre === nombre).length,
    };
  }
  /** Por qué no se puede guardar la unidad (null si se puede). La pantalla avisa antes, pero aquí se revisa siempre. */
  problemaUnidad(d: { id?: string; nombre: string; abreviatura?: string; tipo: Unidad['tipo']; padre?: string; codigo: string }): string | null {
    const otras = this.unidades().filter((u) => u.id !== d.id);
    const nombre = d.nombre.trim();
    const def = this.tipoUnidad(d.tipo);
    if (!def) return 'Ese tipo de unidad no existe.';
    if (nombre.length < 3) return 'Escribe el nombre de la unidad.';
    if (otras.some((u) => u.nombre.toLowerCase() === nombre.toLowerCase())) return 'Ya existe una unidad con ese nombre.';
    if (def.padre.length) {
      const p = d.padre ? this.unidad(d.padre) : undefined;
      if (!p) return 'Elige de qué unidad depende.';
      if (!def.padre.includes(p.tipo)) return `${def.nombre} no puede depender de ${p.nombre}.`;
    }
    const c = d.codigo.trim().toUpperCase();
    if (!c) return 'Escribe el código.';
    if (otras.some((u) => u.codigo === c)) return `El código ${c} ya lo usa otra unidad.`;
    const a = d.abreviatura?.trim().toUpperCase();
    if (a && !/^[A-Z0-9-]{2,12}$/.test(a)) return 'La abreviatura usa de 2 a 12 letras, números o guiones.';
    if (a && otras.some((u) => u.abreviatura === a)) return `La abreviatura ${a} ya la usa otra unidad.`;
    return null;
  }
  guardarUnidad(d: { id?: string; nombre: string; abreviatura?: string; tipo: Unidad['tipo']; padre?: string; codigo: string; region?: string; provincia?: string; distrito?: string }, actor: Actor): Unidad {
    const problema = this.problemaUnidad(d);
    if (problema) throw new Error(problema);
    const previa = d.id ? this.unidadPorId(d.id) : undefined;
    const n = this.unidades().length + 1;
    const u: Unidad = { ...(previa ?? { estado: 'activa', creada: this.reloj.ahora(), creadaPor: actor.nombre }), id: previa?.id ?? `UN-${String(n).padStart(2, '0')}`, nombre: d.nombre.trim(), abreviatura: d.abreviatura?.trim().toUpperCase() || this.sugerirAbreviatura(d.tipo, d.nombre, previa?.id), tipo: d.tipo, padre: d.padre || undefined, codigo: d.codigo.trim().toUpperCase(), region: d.region || undefined, provincia: (d.region && d.provincia) || undefined, distrito: (d.region && d.provincia && d.distrito?.trim()) || undefined } as Unidad;
    this.almacen.mutar((e) => {
      const l = e.unidades ?? [];
      const i = l.findIndex((x) => x.id === u.id);
      if (i >= 0) l[i] = u;
      else l.push(u);
      e.unidades = l;
    });
    const txt = (x: Unidad) => `${x.nombre}${x.abreviatura ? ` (${x.abreviatura})` : ''} · ${nombreTipoUnidad(x.tipo)}${x.padre ? ` · depende de ${x.padre}` : ''} · código ${x.codigo}${x.region ? ` · ${ubicacionTexto(x)}` : ''}`;
    this.bitacora.registrar({ tipo: 'unidad', actor: actor.nombre, actorSub: actor.sub, unidad: u.nombre, ip: IP_LOCAL, detalle: previa ? `Actualizó la unidad ${u.nombre}.` : `Creó la unidad ${u.nombre} (${nombreTipoUnidad(u.tipo)}${u.padre ? `, depende de ${u.padre}` : ''}).`, antes: previa ? txt(previa) : '—', despues: txt(u), resultado: 'ok' });
    return u;
  }
  /** Abreviatura libre que se sugiere a partir del nombre. */
  sugerirAbreviatura(tipo: Unidad['tipo'], nombre: string, excluirId?: string): string {
    return siglaUnidad(tipo, nombre, new Set(this.unidades().filter((u) => u.id !== excluirId && u.abreviatura).map((u) => u.abreviatura!)));
  }
  /** Código libre que se sugiere para una unidad nueva: UT-21, CGC-01-3, PRV-4512, SC-LOG… */
  sugerirCodigo(tipo: Unidad['tipo'], d: { nombre?: string; padre?: string; excluirId?: string } = {}): string {
    const usados = new Set(this.unidades().filter((u) => u.id !== d.excluirId).map((u) => u.codigo));
    const conNumero = (base: string, desde = 1): string => {
      let n = desde;
      while (usados.has(`${base}${String(n).padStart(2, '0')}`)) n++;
      return `${base}${String(n).padStart(2, '0')}`;
    };
    const siguiente = (p: string): string => {
      const n = Math.max(0, ...[...usados].map((c) => new RegExp(`^${p}-(\\d+)$`).exec(c)).map((m) => (m ? Number(m[1]) : 0)));
      return conNumero(`${p}-`, n + 1);
    };
    const nombre = (d.nombre ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (tipo === 'sede') return usados.has('SC') ? siguiente('SC') : 'SC';
    if (tipo === 'oficina') {
      const palabras = nombre.replace(/^sede central\s*·?\s*/i, '').split(/[^A-Za-z0-9]+/).filter((w) => w && !['de', 'del', 'la', 'las', 'los', 'y', 'e', 'el'].includes(w.toLowerCase()));
      const sigla = (palabras.length > 1 ? palabras.map((w) => w[0]).join('').slice(0, 4) : (palabras[0] ?? '').slice(0, 3)).toUpperCase();
      return !sigla ? siguiente('SC') : usados.has(`SC-${sigla}`) ? conNumero(`SC-${sigla}-`, 2) : `SC-${sigla}`;
    }
    if (tipo === 'cgc') {
      const num = /-(\d+)$/.exec(this.unidad(d.padre ?? '')?.codigo ?? '')?.[1];
      if (num) {
        let n = 1;
        while (usados.has(`CGC-${num}-${n}`)) n++;
        return `CGC-${num}-${n}`;
      }
    }
    if (tipo === 'empresa') {
      const ruc = /(\d{4})\D*$/.exec(nombre)?.[1];
      if (ruc && !usados.has(`PRV-${ruc}`)) return `PRV-${ruc}`;
    }
    return siguiente(tipoUnidadDef(tipo)?.codigo || 'UN');
  }
  alternarUnidad(id: string, motivo: string, actor: Actor): void {
    const u = this.unidadPorId(id)!;
    const nuevo = u.estado === 'activa' ? 'inactiva' : 'activa';
    this.almacen.mutar((e) => (e.unidades!.find((x) => x.id === id)!.estado = nuevo));
    this.bitacora.registrar({ tipo: 'unidad', actor: actor.nombre, actorSub: actor.sub, unidad: u.nombre, ip: IP_LOCAL, detalle: `${nuevo === 'inactiva' ? 'Desactivó' : 'Volvió a activar'} la unidad ${u.nombre}. Motivo: ${motivo}.`, antes: u.estado, despues: nuevo, resultado: 'ok' });
  }

  // ---------- Tipos de unidad ----------
  /** Los del sistema y los agregados desde la consola. */
  readonly tiposUnidad = computed(() => todosTiposUnidad());
  tipoUnidad(t: Unidad['tipo']): TipoUnidadDef | undefined {
    return tipoUnidadDef(t);
  }
  /** Sus usuarios son de fuera del PAE: no tiene responsable de accesos propio. */
  esExterna(u: Unidad | Unidad['tipo']): boolean {
    return !!tipoUnidadDef(typeof u === 'string' ? u : u.tipo)?.externos;
  }
  guardarTipoUnidad(d: { id?: TipoUnidad; nombre: string; descripcion: string; padre: TipoUnidad[]; icono: string; codigo: string; externos: boolean }, actor: Actor): TipoUnidadDef {
    const previo = d.id ? this.tipoUnidad(d.id) : undefined;
    const nombre = d.nombre.trim().replace(/\s+/g, ' ');
    // Se revisa aquí aunque la pantalla ya avise: así no se cuela nada desde el navegador.
    const otros = this.tiposUnidad().filter((t) => t.id !== d.id);
    if (d.id && !previo?.propio) throw new Error('Los tipos del sistema no se cambian.');
    if (nombre.length < 3) throw new Error('Escribe el nombre del tipo.');
    if (otros.some((t) => t.nombre.toLowerCase() === nombre.toLowerCase())) throw new Error('Ya existe un tipo con ese nombre.');
    const cod = d.codigo.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,5}$/.test(cod)) throw new Error('El inicio del código usa de 2 a 5 letras o números.');
    if (otros.some((t) => t.codigo === cod)) throw new Error('Ese inicio de código ya lo usa otro tipo.');
    if (d.padre.some((x) => x === d.id || !this.tipoUnidad(x))) throw new Error('Revisa de qué tipo de unidad depende.');
    let id = previo?.id;
    if (!id) {
      const base = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tipo';
      let n = 1;
      while (this.tipoUnidad(`t-${base}${n > 1 ? '-' + n : ''}`)) n++;
      id = `t-${base}${n > 1 ? '-' + n : ''}` as TipoUnidad;
    }
    const t: TipoUnidadDef = { ...(previo ?? { creado: this.reloj.ahora(), creadoPor: actor.nombre }), id, nombre, plural: nombre, descripcion: d.descripcion.trim() || (d.externos ? 'Sus usuarios son de fuera del PAE.' : 'Unidad del PAE.'), padre: d.padre, icono: d.icono, codigo: d.codigo.trim().toUpperCase(), externos: d.externos, propio: true };
    this.almacen.mutar((e) => {
      const l = e.tiposUnidad ?? [];
      const i = l.findIndex((x) => x.id === t.id);
      if (i >= 0) l[i] = t;
      else l.push(t);
      e.tiposUnidad = l;
    });
    const dep = t.padre.length ? `depende de ${t.padre.map(nombreTipoUnidad).join(' o ')}` : 'no depende de otra unidad';
    const txt = (x: TipoUnidadDef) => `${x.nombre} · ${x.padre.length ? 'depende de ' + x.padre.map(nombreTipoUnidad).join(' o ') : 'no depende'} · ${x.externos ? 'usuarios externos' : 'personal del PAE'} · códigos ${x.codigo}-01`;
    this.bitacora.registrar({ tipo: 'unidad', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: previo ? `Cambió el tipo de unidad ${t.nombre}.` : `Creó el tipo de unidad ${t.nombre} (${dep}).`, antes: previo ? txt(previo) : '—', despues: txt(t), resultado: 'ok' });
    return t;
  }
  /** Solo se elimina un tipo agregado desde la consola y que ninguna unidad use. */
  eliminarTipoUnidad(id: TipoUnidad, actor: Actor): boolean {
    const t = this.tipoUnidad(id);
    if (!t?.propio || this.unidades().some((u) => u.tipo === id) || this.tiposUnidad().some((x) => x.padre.includes(id))) return false;
    this.almacen.mutar((e) => (e.tiposUnidad = (e.tiposUnidad ?? []).filter((x) => x.id !== id)));
    this.bitacora.registrar({ tipo: 'unidad', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Eliminó el tipo de unidad ${t.nombre}. Ninguna unidad lo usaba.`, antes: t.nombre, despues: '—', resultado: 'ok' });
    return true;
  }

  // ---------- Dar un acceso a varias personas o a un grupo ----------
  /** ¿La persona pertenece al grupo? Elegir Sede central incluye a las unidades que dependen de ella. */
  enGrupo(i: Identidad, tipos: TipoUsuarioId[], unidades: string[], cargos?: string[]): boolean {
    return (!tipos.length || tipos.includes(i.tipo)) && (!unidades.length || unidades.includes(i.unidad) || unidades.includes(ambitoDe(i.unidad))) && (!cargos?.length || cargos.includes(i.cargo));
  }
  personasDelGrupo(tipos: TipoUsuarioId[], unidades: string[]): Identidad[] {
    return this.idp.identidades().filter((i) => i.estado !== 'baja' && this.enGrupo(i, tipos, unidades));
  }
  /** Para cada persona: si recibirá el acceso, si ya lo tiene o por qué no puede recibirlo. */
  revisarDestinos(perfilId: string, subs: string[], ambito: string, actorSub: string): { sub: string; ambito: string; estado: 'dar' | 'ya' | 'no'; motivo?: string }[] {
    const p = this.perfil(perfilId);
    const c = this.contexto(actorSub);
    return subs.map((sub) => {
      const i = this.idp.identidad(sub);
      const amb = ambito === 'propia' ? (i ? ambitoDe(i.unidad) : '') : ambito;
      if (!i || !p) return { sub, ambito: amb, estado: 'no' as const, motivo: 'No existe' };
      if (this.deBaja(p.app)) return { sub, ambito: amb, estado: 'no' as const, motivo: 'Aplicativo de baja' };
      if (i.estado === 'baja') return { sub, ambito: amb, estado: 'no' as const, motivo: 'Dada de baja' };
      if (i.estado === 'suspendida') return { sub, ambito: amb, estado: 'no' as const, motivo: 'Cuenta suspendida' };
      if (!p.tipos.includes(i.tipo)) return { sub, ambito: amb, estado: 'no' as const, motivo: `El perfil no es para ${nombreTipo(i.tipo)}` };
      if (c.rol === 'organizador' && (!this.alcanza(actorSub, i) || amb !== c.unidad)) return { sub, ambito: amb, estado: 'no' as const, motivo: 'Fuera de tu unidad' };
      if (c.rol === 'organizador' && !this.delegable(c.delegacion, perfilId)) return { sub, ambito: amb, estado: 'no' as const, motivo: 'No está entre los perfiles que puedes dar' };
      if (sub === actorSub) return { sub, ambito: amb, estado: 'no' as const, motivo: 'No puedes darte acceso a ti' };
      if (this.asignacionesDe(sub).some((a) => a.perfil === perfilId && a.ambito === amb)) return { sub, ambito: amb, estado: 'ya' as const };
      const choque = this.combinacionProhibida(sub, perfilId);
      if (choque) return { sub, ambito: amb, estado: 'no' as const, motivo: `Combinación prohibida con ${this.perfil(choque.otro)?.nombre ?? choque.otro}` };
      return { sub, ambito: amb, estado: 'dar' as const };
    });
  }
  darAccesos(d: { perfil: string; subs: string[]; ambito: string; hasta?: number; motivo: string; grupo?: { tipos: TipoUsuarioId[]; unidades: string[]; automatica: boolean } }, actor: Actor): { dados: number; regla?: string } {
    const p = this.perfil(d.perfil)!;
    if (p.privilegiado) throw new Error('Los perfiles del sistema de seguridad se dan uno por uno.');
    // Se vuelve a revisar aquí, no solo en la pantalla: un responsable de accesos solo da los perfiles que le permitieron.
    const c = this.contexto(actor.sub);
    if (c.rol === 'organizador' && !this.delegable(c.delegacion, d.perfil)) throw new Error(`Tu permiso de responsable no incluye ${p.nombre}.`);
    if (c.rol === 'organizador' && d.grupo && (d.grupo.unidades.length !== 1 || d.grupo.unidades[0] !== c.unidad)) throw new Error('Solo puedes dar accesos a grupos de tu unidad.');
    const destinos = this.revisarDestinos(d.perfil, d.subs, d.ambito, actor.sub).filter((x) => x.estado === 'dar');
    let regla: string | undefined;
    if (d.grupo) {
      regla = `R-${String((this.estado().reglas ?? []).length + 1).padStart(2, '0')}`;
      const r: ReglaAcceso = { id: regla, perfil: d.perfil, tipos: d.grupo.tipos, unidades: d.grupo.unidades, ambito: d.ambito, automatica: d.grupo.automatica, ...(d.hasta ? { hasta: d.hasta } : {}), motivo: d.motivo, creada: this.reloj.ahora(), creadaPor: actor.nombre, estado: 'vigente' };
      this.almacen.mutar((e) => (e.reglas = [...(e.reglas ?? []), r]));
    }
    for (const x of destinos) this.asignar(x.sub, d.perfil, x.ambito, actor, { regla, hasta: d.hasta });
    const app = this.idp.cliente(p.app)?.nombre ?? 'Consola del SSO';
    const quien = d.grupo ? `${d.grupo.tipos.map(nombreTipo).join(', ') || 'todos los tipos'} de ${d.grupo.unidades.join(', ') || 'todas las unidades'}` : `${d.subs.length} persona${d.subs.length === 1 ? '' : 's'} elegida${d.subs.length === 1 ? '' : 's'}`;
    if (destinos.length > 1 || d.grupo)
      this.bitacora.registrar({ tipo: 'regla_acceso', actor: actor.nombre + (actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : ''), actorSub: actor.sub, aplicativo: p.app, ip: IP_LOCAL, detalle: `Dio el perfil ${p.nombre} de ${app} a ${destinos.length} personas a la vez (${quien}).${regla ? ` Acceso a un grupo ${regla}${d.grupo?.automatica ? ', también para quienes lleguen después' : ''}.` : ''}${d.hasta ? ` Vence el ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(d.hasta)}.` : ''} Motivo: ${d.motivo}`, resultado: 'ok' });
    return { dados: destinos.length, regla };
  }
  /**
   * Da varios perfiles de una vez a las mismas personas. Revisa todo otra vez aunque la pantalla ya lo
   * haya hecho: perfiles que existan, ninguno del sistema de seguridad, que la delegación los permita y
   * que no haya dos que nadie puede tener juntos.
   */
  darVariosAccesos(d: { perfiles: string[]; subs: string[]; ambito: string; hasta?: number; motivo: string; grupo?: { tipos: TipoUsuarioId[]; unidades: string[]; automatica: boolean } }, actor: Actor): { dados: number; personas: number; reglas: string[] } {
    const perfiles = [...new Set(d.perfiles)];
    if (!perfiles.length) throw new Error('Elige al menos un perfil.');
    const c = this.contexto(actor.sub);
    if (!c.permisos.has('accesos.asignar')) throw new Error('No tienes permiso para dar accesos.');
    for (const id of perfiles) {
      const p = this.perfil(id);
      if (!p) throw new Error('Uno de los perfiles ya no existe.');
      if (p.privilegiado) throw new Error('Los perfiles del sistema de seguridad se dan uno por uno.');
      if (c.rol === 'organizador' && !this.delegable(c.delegacion, id)) throw new Error(`Tu delegación no te permite dar ${p.nombre}.`);
    }
    const choque = this.choqueEntre(perfiles);
    if (choque) {
      this.bitacora.registrar({ tipo: 'restriccion', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Se negó dar varios perfiles a la vez: ${this.textoCombinacion(choque)}`, resultado: 'denegado' });
      throw new Error(`No se pueden dar juntos: ${this.textoCombinacion(choque)}`);
    }
    const reciben = new Set(perfiles.flatMap((id) => this.revisarDestinos(id, d.subs, d.ambito, actor.sub).filter((x) => x.estado === 'dar').map((x) => x.sub)));
    let dados = 0;
    const reglas: string[] = [];
    for (const id of perfiles) {
      const r = this.darAccesos({ ...d, perfil: id }, actor);
      dados += r.dados;
      if (r.regla) reglas.push(r.regla);
    }
    return { dados, personas: reciben.size, reglas };
  }

  /** Al crear o aprobar una cuenta: le da los accesos de los grupos automáticos a los que pertenece. */
  aplicarReglas(sub: string, actor: Actor, app?: string): number {
    const i = this.idp.identidad(sub);
    if (!i) return 0;
    const ahora = this.reloj.ahora();
    let n = 0;
    for (const r of this.reglas().filter((x) => x.estado === 'vigente' && x.automatica && (!x.hasta || x.hasta > ahora))) {
      if (!this.enGrupo(i, r.tipos, r.unidades, r.cargos) || !this.perfil(r.perfil)?.tipos.includes(i.tipo)) continue;
      const suApp = this.perfil(r.perfil)!.app;
      if (this.deBaja(suApp) || (app && app !== suApp)) continue;
      const amb = r.ambito === 'propia' ? ambitoDe(i.unidad) : r.ambito;
      if (this.asignacionesDe(sub).some((a) => a.perfil === r.perfil && a.ambito === amb)) continue;
      if (this.combinacionProhibida(sub, r.perfil)) continue;
      this.asignar(sub, r.perfil, amb, actor, { regla: r.id, hasta: r.hasta, origen: r.cargos?.length ? 'cargo' : 'grupo' });
      n++;
    }
    return n;
  }
  /** Cambia la fecha de fin de un acceso (renovar) o la quita. */
  renovarAcceso(aid: string, hasta: number | undefined, motivo: string, actor: Actor): void {
    const a = this.estado().asignaciones.find((x) => x.id === aid)!;
    const id = this.idp.identidad(a.sub);
    const p = this.perfil(a.perfil);
    const f = (t?: number) => (t ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(t) : 'sin fecha de fin');
    this.almacen.mutar((e) => {
      const x = e.asignaciones.find((y) => y.id === aid)!;
      if (hasta) x.hasta = hasta;
      else delete x.hasta;
    });
    this.bitacora.registrar({ tipo: 'acceso_perfil', actor: actor.nombre + (actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : ''), actorSub: actor.sub, sujeto: id?.nombre, sujetoSub: a.sub, unidad: id?.unidad, aplicativo: p?.app, ip: IP_LOCAL, detalle: `Renovó el perfil ${p?.nombre ?? a.perfil} en ${a.ambito}: ahora vence ${hasta ? 'el ' + f(hasta) : 'nunca (sin fecha de fin)'}. Motivo: ${motivo}.`, antes: f(a.hasta), despues: f(hasta), resultado: 'ok' });
  }
  /** Todos los accesos con su estado de vigencia. */
  accesosConEstado(): (Asignacion & { vigencia: 'vigente' | 'por_vencer' | 'vencido' })[] {
    const ahora = this.reloj.ahora();
    return this.estado().asignaciones.map((a) => ({ ...a, vigencia: !a.hasta || a.hasta - ahora > 15 * 86_400_000 ? ('vigente' as const) : a.hasta > ahora ? ('por_vencer' as const) : ('vencido' as const) }));
  }
  regla(id: string): ReglaAcceso | undefined {
    return this.reglas().find((r) => r.id === id);
  }
  accesosDeRegla(id: string): Asignacion[] {
    return this.estado().asignaciones.filter((a) => a.regla === id);
  }
  retirarRegla(id: string, quitarAccesos: boolean, motivo: string, actor: Actor): number {
    const r = this.regla(id)!;
    const quitar = quitarAccesos ? this.accesosDeRegla(id) : [];
    for (const a of quitar) this.quitar(a.id, actor);
    this.almacen.mutar((e) => (e.reglas!.find((x) => x.id === id)!.estado = 'retirada'));
    this.bitacora.registrar({ tipo: 'regla_acceso', actor: actor.nombre, actorSub: actor.sub, aplicativo: this.perfil(r.perfil)?.app, ip: IP_LOCAL, detalle: `Retiró el acceso a un grupo ${id} (${this.perfil(r.perfil)?.nombre ?? r.perfil}). ${quitarAccesos ? `Se quitaron ${quitar.length} accesos.` : 'Quienes ya lo tenían lo conservan; ya no llega a los nuevos.'} Motivo: ${motivo}.`, antes: 'vigente', despues: 'retirada', resultado: 'ok' });
    return quitar.length;
  }

  // ---------- Cambiar el tipo de usuario, la unidad o el cargo ----------
  /**
   * Qué pasa con sus accesos si cambian su tipo, su unidad o su cargo. No cambia nada: sirve para la
   * vista previa y para revisar otra vez antes de guardar.
   * - Cambia el tipo: se quitan los perfiles que no son para el tipo nuevo y rige otra política.
   * - Cambia la unidad: se quitan los accesos de la unidad anterior (lo seguro en un traslado).
   * - Cambia el cargo o el grupo: se quitan los que le llegaron por el cargo o el grupo anterior.
   * Después le llegan solos los de su cargo y grupo nuevos.
   */
  efectoCambioCuenta(sub: string, d: CuentaPersona, actorSub: string): EfectoCambioCuenta {
    const vacio: EfectoCambioCuenta = { problema: null, cambios: [], quitar: [], llegan: [], sesiones: 0, dejaDeSer: null, revisiones: 0, pedidos: [] };
    const i = this.idp.identidad(sub);
    if (!i) return { ...vacio, problema: 'La cuenta ya no existe.' };
    if (i.estado === 'baja') return { ...vacio, problema: 'La cuenta está dada de baja.' };
    const nueva: CuentaPersona = { tipo: d.tipo, unidad: d.unidad.trim(), cargo: d.cargo.trim() };
    const cambios = cambiosCuenta(i, nueva);
    if (!cambios.length) return vacio;
    const c = this.contexto(actorSub);
    if (!c.permisos.has('accesos.asignar')) return { ...vacio, cambios, problema: 'Cambiar el tipo, la unidad o el cargo mueve sus accesos: necesitas permiso para asignar accesos.' };
    if (!TIPOS_USUARIO.some((t) => t.id === nueva.tipo)) return { ...vacio, cambios, problema: 'Ese tipo de usuario no existe.' };
    if (!nueva.unidad) return { ...vacio, cambios, problema: 'Elige la unidad.' };
    if (nueva.unidad !== i.unidad && this.unidad(nueva.unidad)?.estado !== 'activa') return { ...vacio, cambios, problema: 'Esa unidad no existe o está inactiva.' };
    const persona: Identidad = { ...i, ...nueva };
    if (c.rol === 'organizador' && !this.alcanza(actorSub, persona)) return { ...vacio, cambios, problema: `Solo puedes dejarla en ${c.unidad} y con los tipos de usuario que te delegaron.` };
    const quitar: EfectoCambioCuenta['quitar'] = [];
    const ambAntes = ambitoDe(i.unidad);
    const ambNuevo = ambitoDe(nueva.unidad);
    for (const a of this.asignacionesDe(sub)) {
      const p = this.perfil(a.perfil);
      if (!p) continue;
      const r = a.regla ? this.regla(a.regla) : undefined;
      let motivo = '';
      if (!p.tipos.includes(nueva.tipo)) motivo = `El perfil no es para ${nombreTipo(nueva.tipo)}`;
      else if (r && !this.enGrupo(persona, r.tipos, r.unidades, r.cargos)) motivo = r.cargos?.length ? `Le llegó por ser ${r.cargos.join(', ')}` : `Le llegó por un grupo al que ya no pertenece`;
      else if (!r && a.origen === 'cargo' && nueva.cargo !== i.cargo) motivo = `Le llegó por su cargo anterior`;
      else if (ambNuevo !== ambAntes && a.ambito === ambAntes) motivo = `Era de su unidad anterior`;
      if (motivo) quitar.push({ id: a.id, perfil: a.perfil, ambito: a.ambito, motivo });
    }
    const quedan = this.asignacionesDe(sub).filter((a) => !quitar.some((q) => q.id === a.id));
    const ahora = this.reloj.ahora();
    const llegan: EfectoCambioCuenta['llegan'] = [];
    for (const r of this.reglas().filter((x) => x.estado === 'vigente' && x.automatica && (!x.hasta || x.hasta > ahora))) {
      if (!this.enGrupo(persona, r.tipos, r.unidades, r.cargos) || !this.perfil(r.perfil)?.tipos.includes(nueva.tipo)) continue;
      const amb = r.ambito === 'propia' ? ambNuevo : r.ambito;
      if (quedan.some((a) => a.perfil === r.perfil && a.ambito === amb) || llegan.some((x) => x.perfil === r.perfil && x.ambito === amb)) continue;
      if (this.combinacionProhibida(sub, r.perfil, quedan.map((a) => a.perfil))) continue;
      llegan.push({ perfil: r.perfil, ambito: amb, motivo: r.cargos?.length ? `por ser ${r.cargos.join(', ')}` : `por su grupo ${r.id}` });
    }
    const sesiones = nueva.tipo !== i.tipo ? this.idp.sesionesDe(sub).filter((s) => s.estado === 'activa').length : 0;
    // Si es responsable de accesos y se va a otra unidad, deja de serlo en el mismo paso: solo atiende la unidad donde trabaja.
    const del = this.delegacionDe(sub);
    const dejaDeSer = del && nueva.unidad !== i.unidad ? del.unidad : null;
    const revisiones = dejaDeSer ? this.porRevisarDe(sub).reduce((n, x) => n + x.items.length, 0) : 0;
    const pedidos: EfectoCambioCuenta['pedidos'] = [];
    for (const s of this.solicitudes().filter((x) => x.estado === 'pendiente' && x.sub === sub)) {
      const motivo = !this.perfil(s.perfil)?.tipos.includes(nueva.tipo) ? `El perfil no es para ${nombreTipo(nueva.tipo)}` : ambNuevo !== ambAntes && s.ambito === ambAntes ? 'Era para su unidad anterior' : '';
      if (motivo) pedidos.push({ id: s.id, perfil: s.perfil, ambito: s.ambito, motivo });
    }
    return { problema: null, cambios, quitar, llegan, sesiones, dejaDeSer, revisiones, pedidos };
  }

  /** Guarda el cambio de tipo, unidad o cargo y ajusta sus accesos. Revisa todo otra vez aunque la pantalla ya lo haya hecho. */
  cambiarCuenta(sub: string, d: CuentaPersona, motivo: string, actor: Actor): { cambios: CambioCuenta[]; quitados: number; dados: number; sesiones: number; dejaDeSer: string | null; revisiones: number; pedidos: number } {
    const i = this.idp.identidad(sub);
    if (!i || !this.puede(actor.sub, 'identidades.editar', i)) {
      if (i) this.denegar(actor, 'cambiar el tipo, la unidad o el cargo de un usuario fuera de su alcance', i);
      throw new Error('No puedes cambiar los datos de esta persona.');
    }
    const ef = this.efectoCambioCuenta(sub, d, actor.sub);
    if (ef.problema) {
      this.bitacora.registrar({ tipo: 'datos_persona', actor: actor.nombre, actorSub: actor.sub, sujeto: i.nombre, sujetoSub: sub, unidad: i.unidad, ip: IP_LOCAL, detalle: `Se negó el cambio de tipo, unidad o cargo: ${ef.problema}`, resultado: 'denegado' });
      throw new Error(ef.problema);
    }
    if (!ef.cambios.length) return { cambios: [], quitados: 0, dados: 0, sesiones: 0, dejaDeSer: null, revisiones: 0, pedidos: 0 };
    const r = this.idp.moverCuenta(sub, d, motivo, actor);
    const que = r.cambios.map((c) => `su ${c.campo}`).join(', ').replace(/, (?=[^,]*$)/, ' y ');
    const del = ef.dejaDeSer ? this.delegacionDe(sub) : undefined;
    if (del) this.revocarDelegacion(del.id, `Se trasladó a ${d.unidad.trim()}`, actor);
    for (const q of ef.quitar) this.quitar(q.id, actor, `${q.motivo}: cambió ${que}.`);
    for (const p of ef.pedidos) this.anularSolicitud(p.id, `${p.motivo}: cambió ${que}`, actor);
    // Lo que revisaba pasa a otro; y si su propio responsable era el de su unidad anterior, su revisión pasa al de la nueva.
    const revisiones = this.reasignarRevisiones(sub, actor, del ? `${i.nombre} dejó de ser responsable de accesos de ${del.unidad}` : `${i.nombre} se trasladó a ${d.unidad.trim()}`, { comoRevisor: !!del, comoPersona: r.cambios.some((c) => c.campo === 'unidad') });
    const dados = this.aplicarReglas(sub, actor);
    return { cambios: r.cambios, quitados: ef.quitar.length, dados, sesiones: r.sesiones, dejaDeSer: del?.unidad ?? null, revisiones, pedidos: ef.pedidos.length };
  }

  /** Lo que pasa si se da de baja esta cuenta. La pantalla lo muestra antes y darDeBaja() lo hace. */
  efectoBaja(sub: string): EfectoBaja {
    const suyos = this.estado().asignaciones.filter((a) => a.sub === sub);
    const ids = new Set(suyos.map((a) => a.id));
    return {
      accesos: suyos.length,
      prestados: this.estado().asignaciones.filter((a) => a.reemplazo && ids.has(a.reemplazo.aid)).length,
      dejaDeSer: this.delegacionDe(sub)?.unidad ?? null,
      revisiones: this.porRevisarDe(sub).reduce((n, x) => n + x.items.length, 0),
      pedidos: this.solicitudes().filter((s) => s.estado === 'pendiente' && s.sub === sub).length,
    };
  }

  /**
   * Baja completa: la cuenta deja de ingresar, se le quitan todos sus accesos (y los que prestó), deja de ser responsable,
   * lo que tenía por revisar pasa a otra persona y sus pedidos pendientes se cancelan. El historial se conserva.
   */
  darDeBaja(sub: string, motivo: string, actor: Actor): EfectoBaja {
    const i = this.idp.identidad(sub);
    if (!i || i.estado === 'baja') throw new Error('La cuenta ya está dada de baja.');
    if (!this.puede(actor.sub, 'identidades.baja', i)) {
      this.denegar(actor, 'dar de baja una cuenta fuera de su alcance', i);
      throw new Error('No puedes dar de baja esta cuenta.');
    }
    const ef = this.efectoBaja(sub);
    this.idp.baja(sub, motivo, actor);
    const del = this.delegacionDe(sub);
    if (del) this.revocarDelegacion(del.id, 'Se dio de baja su cuenta', actor);
    for (const id of this.estado().asignaciones.filter((a) => a.sub === sub).map((a) => a.id)) this.quitar(id, actor, 'Se dio de baja su cuenta.');
    for (const s of this.solicitudes().filter((x) => x.estado === 'pendiente' && x.sub === sub)) this.anularSolicitud(s.id, 'Se dio de baja su cuenta', actor);
    this.reasignarRevisiones(sub, actor, `se dio de baja la cuenta de ${i.nombre}`, { comoRevisor: true, comoPersona: false });
    return ef;
  }

  /** Accesos automáticos (por su cargo o grupo) que le llegarían hoy a esta persona. */
  reglasQueLlegan(sub: string): { perfil: string; ambito: string }[] {
    const i = this.idp.identidad(sub);
    if (!i) return [];
    const ahora = this.reloj.ahora();
    const tiene = this.asignacionesDe(sub);
    const l: { perfil: string; ambito: string }[] = [];
    for (const r of this.reglas().filter((x) => x.estado === 'vigente' && x.automatica && (!x.hasta || x.hasta > ahora))) {
      if (!this.enGrupo(i, r.tipos, r.unidades, r.cargos) || !this.perfil(r.perfil)?.tipos.includes(i.tipo)) continue;
      if (this.deBaja(this.perfil(r.perfil)!.app)) continue;
      const amb = r.ambito === 'propia' ? ambitoDe(i.unidad) : r.ambito;
      if (tiene.some((a) => a.perfil === r.perfil && a.ambito === amb) || l.some((x) => x.perfil === r.perfil && x.ambito === amb)) continue;
      if (this.combinacionProhibida(sub, r.perfil, l.map((x) => x.perfil))) continue;
      l.push({ perfil: r.perfil, ambito: amb });
    }
    return l;
  }

  /** Solo quien registra usuarios puede consultar los datos de una persona. */
  async consultarPersona(dni: string, actor: Actor): Promise<RespuestaPersona> {
    if (!this.puede(actor.sub, 'identidades.crear')) {
      this.denegar(actor, 'consultar los datos de una persona');
      throw new Error('No puedes consultar los datos de una persona.');
    }
    return this.idp.consultarPersona(dni, actor);
  }

  /** Se puede reactivar una cuenta suspendida o dada de baja (no un alta que se rechazó). */
  sePuedeReactivar(i: Identidad): boolean {
    return i.estado === 'suspendida' || (i.estado === 'baja' && !i.rechazada);
  }

  /**
   * Reactiva la cuenta. Si estaba de baja vuelve la misma cuenta, con su usuario y su historial, pero sin accesos:
   * solo le llegan los automáticos de su cargo o grupo, y crea una contraseña nueva.
   */
  async reactivar(sub: string, motivo: string, actor: Actor): Promise<{ deBaja: boolean; dados: number }> {
    const i = this.idp.identidad(sub);
    if (!i || !this.sePuedeReactivar(i)) throw new Error('Esta cuenta no se puede reactivar.');
    if (!this.puede(actor.sub, 'identidades.reactivar', i)) {
      this.denegar(actor, 'reactivar una cuenta fuera de su alcance', i);
      throw new Error('No puedes reactivar esta cuenta.');
    }
    const deBaja = i.estado === 'baja';
    this.idp.reactivar(sub, motivo, actor);
    if (!deBaja) return { deBaja, dados: 0 };
    const dados = this.aplicarReglas(sub, actor);
    if (this.idp.viaIngreso(i) !== 'directorio') await this.idp.reiniciarClave(sub, `Volvió a tener cuenta. ${motivo}`, actor, true);
    return { deBaja, dados };
  }

  /**
   * Pasa a otra persona los accesos pendientes de revisar cuando quien revisaba ya no puede (comoRevisor) o cuando la
   * persona revisada cambió de unidad y su revisor era el responsable de la anterior (comoPersona).
   */
  private reasignarRevisiones(sub: string, actor: Actor, porque: string, o: { comoRevisor: boolean; comoPersona: boolean }): number {
    const persona = this.idp.identidad(sub);
    const plan: { rev: string; aid: string; antes: string; revisor: string }[] = [];
    for (const r of this.revisiones().filter((x) => x.estado === 'abierta')) {
      for (const it of r.items) {
        const a = this.asignacion(it.aid);
        if (!a || it.decision) continue;
        let nuevo: string | undefined;
        if (o.comoRevisor && it.revisor === sub) nuevo = this.revisorDe(a, r.creadaPorSub, sub);
        else if (o.comoPersona && it.sub === sub && persona) {
          const d = this.delegacionDe(it.revisor);
          if (d && d.unidad !== persona.unidad) nuevo = this.revisorDe(a, r.creadaPorSub);
        }
        if (nuevo && nuevo !== it.revisor) plan.push({ rev: r.id, aid: it.aid, antes: it.revisor, revisor: nuevo });
      }
    }
    if (!plan.length) return 0;
    this.almacen.mutar((e) => {
      for (const x of plan) {
        const it = e.revisiones?.find((r) => r.id === x.rev)?.items.find((y) => y.aid === x.aid);
        if (it) it.revisor = x.revisor;
      }
    });
    const porRevisor = new Map<string, number>();
    for (const x of plan) porRevisor.set(x.revisor, (porRevisor.get(x.revisor) ?? 0) + 1);
    for (const [s, n] of porRevisor) this.avisarEvento('revision', [s], `Te pasaron ${n} ${n === 1 ? 'acceso' : 'accesos'} por revisar`, `Porque ${porque}.`, 'info', '/admin/revisiones');
    const a = [...porRevisor].map(([s, n]) => `${n} a ${this.idp.identidad(s)?.nombre ?? s}`).join(', ');
    this.bitacora.registrar({ tipo: 'revision_accesos', actor: actor.nombre, actorSub: actor.sub, sujeto: persona?.nombre, sujetoSub: sub, unidad: persona?.unidad, ip: IP_LOCAL, detalle: `Pasaron a otra persona ${plan.length === 1 ? '1 acceso' : `${plan.length} accesos`} por revisar (${a}) porque ${porque}.`, resultado: 'ok' });
    return plan.length;
  }

  quitar(asignacionId: string, actor: Actor, motivo?: string): void {
    const a = this.estado().asignaciones.find((x) => x.id === asignacionId);
    if (!a) return;
    const id = this.idp.identidad(a.sub)!;
    const p = this.perfil(a.perfil)!;
    // Si alguien lo tenía prestado (delegación temporal), también se le quita.
    for (const r of this.estado().asignaciones.filter((x) => x.reemplazo?.aid === asignacionId)) this.quitar(r.id, actor, `Se quitó el acceso del titular, ${id.nombre}.`);
    this.almacen.mutar((e) => (e.asignaciones = e.asignaciones.filter((x) => x.id !== asignacionId)));
    if (p.privilegiado && !this.esPrivilegiada(a.sub)) this.idp.fijarExigeAutenticador(a.sub, false);
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    this.bitacora.registrar({ tipo: 'acceso_perfil', actor: actor.nombre + como, actorSub: actor.sub, sujeto: id.nombre, sujetoSub: a.sub, unidad: id.unidad, aplicativo: p.app, ip: IP_LOCAL, detalle: `Le quitó el perfil ${p.nombre} en ${a.ambito}. Su siguiente acción en ese aplicativo se niega aunque su credencial siga vigente.${motivo ? ` Motivo: ${motivo}` : ''}`, antes: p.nombre, despues: '—', resultado: 'ok' });
  }

  // ---------- Revisión periódica de accesos ----------
  revision(id: string): RevisionAccesos | undefined {
    return this.estado().revisiones?.find((r) => r.id === id);
  }

  /** Personas activas que tienen un perfil del sistema de seguridad. */
  private conPerfil(perfil: string): string[] {
    const ahora = this.reloj.ahora();
    return [...new Set(this.estado().asignaciones.filter((a) => a.perfil === perfil && (!a.hasta || a.hasta > ahora)).map((a) => a.sub))].filter((sub) => this.idp.identidad(sub)?.estado === 'activa');
  }

  /** Quién revisa un acceso: el responsable de accesos de la unidad de la persona; si no hay, o el perfil es privilegiado, un administrador. Nunca la propia persona. */
  revisorDe(a: Asignacion, creadorSub: string, excluir?: string): string | undefined {
    const i = this.idp.identidad(a.sub);
    const p = this.perfil(a.perfil);
    if (!i || !p) return undefined;
    const oficiales = this.conPerfil('p-seg-oficial');
    const admins = this.conPerfil('p-seg-admin');
    const sirve = (s: string) => s !== a.sub && s !== excluir && this.idp.identidad(s)?.estado === 'activa';
    if (p.privilegiado || p.app === 'consola') return [creadorSub, ...oficiales, ...admins].find(sirve);
    const ahora = this.reloj.ahora();
    const org = this.estado().delegaciones.find((d) => d.estado === 'vigente' && d.hasta > ahora && d.unidad === i.unidad && d.permisos.asignarAccesos && sirve(d.sub) && this.delegable(d, a.perfil));
    if (org) return org.sub;
    // Primero otro administrador de accesos: así quien abre la revisión no carga con todo.
    return [...admins.filter((s) => s !== creadorSub), creadorSub, ...oficiales].find(sirve);
  }

  /** Cómo se presenta a quien revisa: su papel en el SSO. */
  papelDe(sub: string): string {
    const d = this.delegacionDe(sub);
    if (d) return `Responsable de accesos · ${d.unidad}`;
    if (this.conPerfil('p-seg-oficial').includes(sub)) return 'Oficial de seguridad';
    if (this.conPerfil('p-seg-admin').includes(sub)) return 'Administrador de accesos';
    return this.idp.identidad(sub)?.cargo ?? '';
  }

  /** Los accesos vigentes que entran en una revisión, con quién revisa cada uno. */
  planRevision(unidades: string[], apps: string[], creadorSub: string): ItemRevision[] {
    const ahora = this.reloj.ahora();
    return this.estado()
      .asignaciones.filter((a) => !a.hasta || a.hasta > ahora)
      .flatMap((a) => {
        const i = this.idp.identidad(a.sub);
        const p = this.perfil(a.perfil);
        if (!i || !p || !this.enGrupo(i, [], unidades) || (apps.length && !apps.includes(p.app))) return [];
        const revisor = this.revisorDe(a, creadorSub);
        return revisor ? [{ aid: a.id, sub: a.sub, perfil: a.perfil, ambito: a.ambito, revisor }] : [];
      });
  }

  /** Estado de un ítem: decidido, pendiente o resuelto porque el acceso ya no existe. */
  estadoItem(it: ItemRevision): DecisionRevision | 'pendiente' | 'ya_no_existe' {
    if (it.decision) return it.decision;
    return this.asignacion(it.aid) ? 'pendiente' : 'ya_no_existe';
  }

  /** Accesos que esta persona tiene por revisar en las revisiones abiertas. */
  porRevisarDe(sub: string): { revision: RevisionAccesos; items: ItemRevision[] }[] {
    return this.revisiones()
      .filter((r) => r.estado === 'abierta')
      .map((r) => ({ revision: r, items: r.items.filter((it) => it.revisor === sub && this.estadoItem(it) === 'pendiente') }))
      .filter((x) => x.items.length);
  }

  iniciarRevision(d: { nombre: string; unidades: string[]; apps: string[]; dias: number; siNoResponde: DecisionRevision }, actor: Actor): RevisionAccesos {
    const ahora = this.reloj.ahora();
    const id = `RV-${String((this.estado().revisiones?.length ?? 0) + 1).padStart(2, '0')}`;
    const items = this.planRevision(d.unidades, d.apps, actor.sub);
    const r: RevisionAccesos = { id, nombre: d.nombre, unidades: d.unidades, apps: d.apps, limite: ahora + d.dias * 86_400_000, siNoResponde: d.siNoResponde, creada: ahora, creadaPor: actor.nombre, creadaPorSub: actor.sub, estado: 'abierta', items };
    this.almacen.mutar((e) => (e.revisiones = [...(e.revisiones ?? []), r]));
    const f = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(r.limite);
    const porRevisor = new Map<string, number>();
    for (const it of items) porRevisor.set(it.revisor, (porRevisor.get(it.revisor) ?? 0) + 1);
    for (const [sub, n] of porRevisor) this.avisarEvento('revision', [sub], `Tienes ${n} ${n === 1 ? 'acceso' : 'accesos'} por revisar`, `${d.nombre} (${id}). Plazo: ${f}. Confirma si tu gente aún los necesita.`, 'info', '/admin/revisiones');
    const alcance = `${d.unidades.join(', ') || 'todas las unidades'}; ${d.apps.length ? d.apps.map((x) => this.idp.cliente(x)?.nombre ?? (x === 'consola' ? 'Consola del SSO' : x)).join(', ') : 'todos los aplicativos'}`;
    this.bitacora.registrar({ tipo: 'revision_accesos', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Abrió la revisión de accesos ${id} ${d.nombre}: ${items.length === 1 ? '1 acceso' : `${items.length} accesos`} a cargo de ${porRevisor.size === 1 ? '1 persona' : `${porRevisor.size} personas`} (${alcance}). Plazo: ${f}. Si nadie responde, el acceso ${d.siNoResponde === 'quitar' ? 'se quita' : 'se mantiene'}.`, antes: '—', despues: 'abierta', resultado: 'ok' });
    return r;
  }

  /** Guarda las decisiones de quien revisa. Lo que se quita, se quita en el acto. */
  decidirRevision(id: string, decisiones: Record<string, DecisionRevision>, actor: Actor): { mantener: number; quitar: number } {
    const r = this.revision(id)!;
    const ahora = this.reloj.ahora();
    const validos = r.items.filter((it) => it.revisor === actor.sub && decisiones[it.aid] && this.estadoItem(it) === 'pendiente');
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    for (const it of validos) if (decisiones[it.aid] === 'quitar') this.quitar(it.aid, actor, `revisión de accesos ${id}: ya no lo necesita.`);
    this.almacen.mutar((e) => {
      const x = e.revisiones!.find((y) => y.id === id)!;
      for (const it of x.items) if (validos.some((v) => v.aid === it.aid)) Object.assign(it, { decision: decisiones[it.aid], decidido: ahora, decididoPor: actor.nombre + como });
    });
    const quitar = validos.filter((it) => decisiones[it.aid] === 'quitar').length;
    const mantener = validos.length - quitar;
    this.bitacora.registrar({ tipo: 'revision_accesos', actor: actor.nombre + como, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Revisó ${validos.length} ${validos.length === 1 ? 'acceso' : 'accesos'} en ${id}: mantiene ${mantener}, quita ${quitar}.`, resultado: 'ok' });
    return { mantener, quitar };
  }

  /** Avisa a quienes aún tienen accesos por revisar. Devuelve a cuántas personas. */
  recordarRevision(id: string): number {
    const r = this.revision(id)!;
    const faltan = new Map<string, number>();
    for (const it of r.items) if (this.estadoItem(it) === 'pendiente') faltan.set(it.revisor, (faltan.get(it.revisor) ?? 0) + 1);
    const f = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(r.limite);
    for (const [sub, n] of faltan) this.avisarEvento('revision', [sub], `Recordatorio: te faltan ${n} ${n === 1 ? 'acceso' : 'accesos'} por revisar`, `${r.nombre} (${r.id}). Plazo: ${f}.`, 'aviso', '/admin/revisiones');
    return faltan.size;
  }

  /** Cierra la revisión. Lo que nadie revisó se mantiene o se quita, según se eligió al abrirla. */
  cerrarRevision(id: string, motivo: string, actor: Actor): { sinRespuesta: number; quitados: number } {
    const r = this.revision(id)!;
    const pendientes = r.items.filter((it) => this.estadoItem(it) === 'pendiente');
    if (r.siNoResponde === 'quitar') for (const it of pendientes) this.quitar(it.aid, actor, `revisión de accesos ${id}: nadie confirmó que lo necesita antes del plazo.`);
    const ahora = this.reloj.ahora();
    this.almacen.mutar((e) => {
      const x = e.revisiones!.find((y) => y.id === id)!;
      x.estado = 'cerrada';
      x.cerrada = ahora;
      x.cerradaPor = actor.nombre;
      for (const it of x.items) if (pendientes.some((p) => p.aid === it.aid)) Object.assign(it, { decision: r.siNoResponde, sinRespuesta: true, decidido: ahora, decididoPor: 'Cierre de la revisión' });
    });
    const c = this.revision(id)!.items;
    const mant = c.filter((it) => it.decision === 'mantener').length;
    const quit = c.filter((it) => it.decision === 'quitar').length;
    this.bitacora.registrar({ tipo: 'revision_accesos', actor: actor.nombre, actorSub: actor.sub, ip: IP_LOCAL, detalle: `Cerró la revisión ${id}: ${mant} accesos se mantienen y ${quit} se quitaron. ${pendientes.length ? `${pendientes.length} no se revisaron a tiempo y ${r.siNoResponde === 'quitar' ? 'se quitaron' : 'se mantienen como no revisados'}.` : 'Todo se revisó a tiempo.'} Motivo: ${motivo}`, antes: 'abierta', despues: 'cerrada', resultado: 'ok' });
    return { sinRespuesta: pendientes.length, quitados: r.siNoResponde === 'quitar' ? pendientes.length : 0 };
  }

  asignacion(id: string): Asignacion | undefined {
    return this.estado().asignaciones.find((a) => a.id === id);
  }

  // ---------- Solicitudes de acceso ----------
  solicitud(id: string): SolicitudAcceso | undefined {
    return this.estado().solicitudes?.find((s) => s.id === id);
  }

  /** ¿Puede decidir esta solicitud? Separa funciones: ni el beneficiario ni quien la pidió la deciden. */
  puedeDecidir(actorSub: string, s: SolicitudAcceso): boolean {
    const i = this.idp.identidad(s.sub);
    const perfil = this.perfil(s.perfil);
    if (!i || !perfil || s.estado !== 'pendiente') return false;
    if (actorSub === s.sub || actorSub === s.solicitante) return false;
    if (!this.puede(actorSub, 'accesos.asignar', i)) return false;
    const c = this.contexto(actorSub);
    if (c.rol === 'organizador') return this.delegable(c.delegacion, s.perfil) && s.ambito === c.unidad;
    if (perfil.privilegiado) return c.rol === 'oficial';
    return true;
  }

  /** Solicitudes que ve quien administra: todas, o las de su unidad si es responsable de accesos. */
  solicitudesVisibles(actorSub: string): SolicitudAcceso[] {
    const c = this.contexto(actorSub);
    if (c.rol === 'organizador') return this.solicitudes().filter((s) => s.ambito === c.unidad || this.idp.identidad(s.sub)?.unidad === c.unidad);
    return c.rol ? this.solicitudes() : [];
  }

  /** Quienes pueden decidir una solicitud (para avisarles). */
  private decisores(s: SolicitudAcceso): string[] {
    const subs = new Set([...this.aprobadores(), ...this.estado().delegaciones.filter((d) => d.estado === 'vigente').map((d) => d.sub)]);
    return [...subs].filter((sub) => {
      const c = this.contexto(sub);
      if (c.rol === 'organizador') return c.delegacion?.permisos.asignarAccesos && this.delegable(c.delegacion, s.perfil) && s.ambito === c.unidad && sub !== s.sub && sub !== s.solicitante;
      return sub !== s.sub && sub !== s.solicitante;
    });
  }

  solicitar(d: { sub: string; perfil: string; ambito: string; justificacion: string }, actor: Actor): SolicitudAcceso {
    const i = this.idp.identidad(d.sub)!;
    const p = this.perfil(d.perfil)!;
    this.exigirActivo(p.app);
    const choque = this.combinacionProhibida(d.sub, d.perfil);
    if (choque) throw new Error(this.textoCombinacion(choque));
    const n = (this.estado().solicitudes?.length ?? 0) + 1;
    const s: SolicitudAcceso = { id: `SOL-${String(n).padStart(4, '0')}`, ...d, solicitante: actor.sub, estado: 'pendiente', creada: this.reloj.ahora() };
    this.almacen.mutar((e) => (e.solicitudes = [...(e.solicitudes ?? []), s]));
    const app = this.idp.cliente(p.app)?.nombre ?? p.app;
    const para = actor.sub === d.sub ? '' : ` para ${i.nombre}`;
    this.bitacora.registrar({ tipo: 'solicitud_acceso', actor: actor.nombre, actorSub: actor.sub, sujeto: i.nombre, sujetoSub: i.sub, unidad: i.unidad, aplicativo: p.app, ip: IP_LOCAL, detalle: `Pidió${para} el perfil ${p.nombre} en ${app}, ámbito ${d.ambito}. Motivo: ${d.justificacion}`, antes: '—', despues: 'pendiente', resultado: 'ok' });
    this.avisarEvento('solicitud_nueva', this.decisores(s), 'Una solicitud de acceso espera tu decisión', `${i.nombre} · ${p.nombre} en ${d.ambito}.`, 'info', '/admin/solicitudes');
    return s;
  }

  aprobarSolicitud(id: string, comentario: string, actor: Actor): void {
    const s = this.solicitud(id)!;
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    const aid = this.asignar(s.sub, s.perfil, s.ambito, actor, { origen: 'solicitud', solicitud: s.id });
    this.cerrarSolicitud(id, { estado: 'aprobada', comentario, asignacion: aid }, actor);
    const p = this.perfil(s.perfil);
    const i = this.idp.identidad(s.sub);
    this.bitacora.registrar({ tipo: 'solicitud_acceso', actor: actor.nombre + como, actorSub: actor.sub, sujeto: i?.nombre, sujetoSub: s.sub, unidad: i?.unidad, aplicativo: p?.app, ip: IP_LOCAL, detalle: `Aprobó la solicitud ${s.id}: perfil ${p?.nombre} en ${s.ambito}.${comentario ? ` Comentario: ${comentario}` : ''}`, antes: 'pendiente', despues: 'aprobada', resultado: 'ok' });
    this.avisarResultado(s, true, comentario);
  }

  rechazarSolicitud(id: string, motivo: string, actor: Actor): void {
    const s = this.solicitud(id)!;
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    this.cerrarSolicitud(id, { estado: 'rechazada', comentario: motivo }, actor);
    const p = this.perfil(s.perfil);
    const i = this.idp.identidad(s.sub);
    this.bitacora.registrar({ tipo: 'solicitud_acceso', actor: actor.nombre + como, actorSub: actor.sub, sujeto: i?.nombre, sujetoSub: s.sub, unidad: i?.unidad, aplicativo: p?.app, ip: IP_LOCAL, detalle: `Rechazó la solicitud ${s.id}: perfil ${p?.nombre} en ${s.ambito}. Motivo: ${motivo}`, antes: 'pendiente', despues: 'rechazada', resultado: 'ok' });
    this.avisarResultado(s, false, motivo);
  }

  cancelarSolicitud(id: string, actor: Actor): void {
    const s = this.solicitud(id);
    if (!s || s.estado !== 'pendiente' || (actor.sub !== s.solicitante && actor.sub !== s.sub)) return;
    this.cerrarSolicitud(id, { estado: 'cancelada', comentario: 'Cancelada por quien la pidió.' }, actor);
    const i = this.idp.identidad(s.sub);
    this.bitacora.registrar({ tipo: 'solicitud_acceso', actor: actor.nombre, actorSub: actor.sub, sujeto: i?.nombre, sujetoSub: s.sub, unidad: i?.unidad, aplicativo: this.perfil(s.perfil)?.app, ip: IP_LOCAL, detalle: `Canceló la solicitud ${s.id}.`, antes: 'pendiente', despues: 'cancelada', resultado: 'ok' });
  }

  /** Cancela un pedido pendiente que ya no sirve (la persona cambió de unidad o de tipo, o se dio de baja). */
  private anularSolicitud(id: string, motivo: string, actor: Actor): void {
    const s = this.solicitud(id);
    if (!s || s.estado !== 'pendiente') return;
    this.cerrarSolicitud(id, { estado: 'cancelada', comentario: `${motivo}.` }, actor);
    const i = this.idp.identidad(s.sub);
    const p = this.perfil(s.perfil);
    this.bitacora.registrar({ tipo: 'solicitud_acceso', actor: actor.nombre, actorSub: actor.sub, sujeto: i?.nombre, sujetoSub: s.sub, unidad: i?.unidad, aplicativo: p?.app, ip: IP_LOCAL, detalle: `Se canceló la solicitud ${s.id} (${p?.nombre} en ${s.ambito}). Motivo: ${motivo}.`, antes: 'pendiente', despues: 'cancelada', resultado: 'ok' });
    const avisar = [...new Set([s.sub, s.solicitante])].filter((x) => x !== actor.sub && this.idp.identidad(x)?.estado === 'activa');
    this.avisarEvento('solicitud_resultado', avisar, 'Se canceló una solicitud de acceso', `${p?.nombre} en ${s.ambito}. Motivo: ${motivo}.`, 'aviso', '/solicitudes');
  }

  private cerrarSolicitud(id: string, cambios: Partial<SolicitudAcceso>, actor: Actor): void {
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    this.almacen.mutar((e) => {
      const x = e.solicitudes?.find((y) => y.id === id);
      if (x) Object.assign(x, cambios, { decidida: this.reloj.ahora(), decididaPor: actor.nombre + como, decididaPorSub: actor.sub });
    });
  }

  private avisarResultado(s: SolicitudAcceso, ok: boolean, texto: string): void {
    const p = this.perfil(s.perfil);
    const msg = `${p?.nombre} en ${s.ambito}.${texto ? ` ${ok ? 'Comentario' : 'Motivo'}: ${texto}` : ''}`;
    this.avisarEvento('solicitud_resultado', [...new Set([s.sub, s.solicitante])], ok ? 'Tu solicitud de acceso fue aprobada' : 'Tu solicitud de acceso fue rechazada', msg, ok ? 'ok' : 'aviso', '/solicitudes');
  }

  delegacion(id: string): Delegacion | undefined {
    return this.estado().delegaciones.find((d) => d.id === id);
  }

  /**
   * Por qué una persona no puede ser responsable de accesos de una unidad (null si puede). La pantalla la usa para
   * filtrar y apagar el botón, y delegar() la vuelve a revisar: quitar el disabled desde el navegador no sirve.
   */
  motivoNoOrganizador(sub: string, unidad: string): string | null {
    const i = this.idp.identidad(sub);
    const u = this.unidad(unidad);
    if (!i) return 'La persona no existe.';
    if (!u || u.estado !== 'activa') return 'La unidad no existe o está inactiva.';
    if (this.esExterna(u)) return `Los usuarios de ${u.nombre} son de fuera del PAE: no lleva responsable de accesos.`;
    if (i.tipo !== 'personal_pae') return 'Solo el personal del PAE puede ser responsable de accesos.';
    if (i.estado !== 'activa') return `${i.nombre} no tiene la cuenta activa.`;
    if (i.unidad !== u.nombre) return `${i.nombre} no trabaja en ${u.nombre}: solo puede organizar su propia unidad.`;
    if (this.esPrivilegiada(sub)) return `${i.nombre} tiene permisos altos de seguridad: no puede ser responsable de accesos.`;
    const d = this.delegacionDe(sub);
    if (d && d.unidad !== u.nombre) return `${i.nombre} ya organiza ${d.unidad}.`;
    return null;
  }

  delegar(d: { sub: string; unidad: string; tipos: TipoUsuarioId[]; permisos: PermisosDelegados; apps: string[]; perfiles?: string[]; hasta: number }, actor: Actor): Delegacion {
    const motivo = this.motivoNoOrganizador(d.sub, d.unidad);
    if (motivo) throw new Error(motivo);
    if (!d.tipos.length) throw new Error('Elige al menos un tipo de usuario.');
    if (!(d.hasta > this.reloj.ahora())) throw new Error('La fecha de fin debe ser futura.');
    const id = this.idp.identidad(d.sub)!;
    const existente = this.delegacionDe(d.sub);
    const n = this.estado().delegaciones.length + 1;
    const nueva: Delegacion = { ...d, id: existente?.id ?? `DL-${String(n).padStart(2, '0')}`, otorgadoPor: actor.nombre, creado: existente?.creado ?? this.reloj.ahora(), estado: 'vigente' };
    this.almacen.mutar((e) => {
      const i = e.delegaciones.findIndex((x) => x.id === nueva.id);
      if (i >= 0) e.delegaciones[i] = nueva;
      else e.delegaciones.push(nueva);
    });
    const permisos = (Object.keys(d.permisos) as (keyof PermisosDelegados)[]).filter((k) => d.permisos[k]).map((k) => NOMBRE_PERMISO_DELEGADO[k].toLowerCase());
    this.bitacora.registrar({
      tipo: 'delegacion',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: d.unidad,
      ip: IP_LOCAL,
      detalle: `${existente ? 'Actualizó los límites de' : 'Nombró a'} ${id.nombre} como responsable de accesos de ${d.unidad} hasta el ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(d.hasta)}. Puede: ${permisos.join(', ') || 'solo ver'}. Tipos: ${d.tipos.map(nombreTipo).join(', ')}.${d.perfiles?.length ? ` Perfiles que puede dar: ${d.perfiles.map((x) => this.perfil(x)?.nombre ?? x).join(', ')}.` : ''}`,
      antes: existente ? `${existente.unidad} · ${existente.tipos.map(nombreTipo).join(', ')}` : '—',
      despues: `${d.unidad} · ${d.tipos.map(nombreTipo).join(', ')}`,
      resultado: 'ok',
    });
    return nueva;
  }

  revocarDelegacion(delegacionId: string, motivo: string, actor: Actor): void {
    const d = this.delegacion(delegacionId)!;
    const id = this.idp.identidad(d.sub);
    this.almacen.mutar((e) => (e.delegaciones.find((x) => x.id === delegacionId)!.estado = 'revocada'));
    this.bitacora.registrar({ tipo: 'delegacion', actor: actor.nombre, actorSub: actor.sub, sujeto: id?.nombre, sujetoSub: d.sub, unidad: d.unidad, ip: IP_LOCAL, detalle: `${id?.nombre ?? 'La persona'} dejó de ser responsable de accesos de ${d.unidad}. Motivo: ${motivo}.`, antes: 'vigente', despues: 'revocada', resultado: 'ok' });
  }
}
