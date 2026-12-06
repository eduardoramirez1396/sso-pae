import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { CookieSsoStore } from '@core/estado/cookie-sso.store';
import { IdpStore } from '@core/estado/idp.store';
import { NotificacionesService } from '@core/externos/notificaciones.service';
import { MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Sesion } from '../models/sesion.model';
import { identificarNavegador } from '../utils/sesion.util';

@Injectable({ providedIn: 'root' })
export class SesionesService {
  private readonly idpStore = inject(IdpStore);
  private readonly cookieSsoStore = inject(CookieSsoStore);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly relojService = inject(RelojService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly notificacionesService = inject(NotificacionesService);

  readonly sesiones = computed(() => this.idpStore.valor().sesiones);
  readonly sid = this.cookieSsoStore.valor.asReadonly();
  readonly sesionActual = computed<Sesion | null>(() => {
    const sid = this.cookieSsoStore.valor();
    return sid ? (this.idpStore.valor().sesiones.find((s) => s.sid === sid && s.estado === 'activa') ?? null) : null;
  });
  readonly personaActual = computed<Identidad | null>(() => {
    const s = this.sesionActual();
    return s ? (this.consultaUsuariosService.identidad(s.sub) ?? null) : null;
  });
  readonly navegador = identificarNavegador();

  sesion(sid: string): Sesion | undefined {
    return this.idpStore.valor().sesiones.find((s) => s.sid === sid);
  }

  sesionesDe(sub: string): Sesion[] {
    return this.idpStore
      .valor()
      .sesiones.filter((s) => s.sub === sub)
      .sort((a, b) => b.inicio - a.inicio);
  }

  sesionVigente(sid: string): boolean {
    const s = this.sesion(sid);
    return !!s && s.estado === 'activa' && !s.anulacionPendiente && this.restante(s).ms > 0;
  }

  restante(s: Sesion): { ms: number; motivo: 'inactividad' | 'maximo' } {
    const porInactividad = s.ultimaActividad + s.inactividadMin * MIN;
    const fin = Math.min(s.venceMax, porInactividad);
    return { ms: fin - this.relojService.ahora(), motivo: porInactividad < s.venceMax ? 'inactividad' : 'maximo' };
  }

  motivoUltimoCierre(): string | null {
    const sid = this.cookieSsoStore.valor();
    if (!sid) return null;
    const s = this.sesion(sid);
    if (!s || s.estado === 'activa') return null;
    return s.motivoFin ?? null;
  }

  olvidarCookie(): void {
    this.cookieSsoStore.fijar(null);
  }

  tocarActividad(): void {
    const s = this.sesionActual();
    if (!s) return;
    const ahora = this.relojService.ahora();
    if (this.restante(s).ms <= 0) return;
    if (ahora - s.ultimaActividad < 10_000) return;
    this.idpStore.mutar((e) => (e.sesiones.find((x) => x.sid === s.sid)!.ultimaActividad = ahora));
  }

  revisarVencimiento(): string | null {
    const s = this.sesionActual();
    if (!s) return null;
    const r = this.restante(s);
    if (r.ms > 0) return null;
    const motivo =
      r.motivo === 'inactividad'
        ? `Se cerró por inactividad (${s.inactividadMin} min sin actividad)`
        : 'Llegó a la duración máxima de la sesión';
    this.finalizarSesion(s.sid, 'vencida', motivo, { nombre: 'Sistema', sub: '' });
    return motivo;
  }

  finalizarSesion(sid: string, estado: 'cerrada' | 'anulada' | 'vencida', motivo: string, actor: Actor): void {
    const s = this.sesion(sid);
    if (!s || s.estado !== 'activa') return;
    const id = this.consultaUsuariosService.identidad(s.sub);
    const ahora = this.relojService.ahora();
    if (estado === 'anulada' && s.sinSenal) {
      // La credencial de campo vale sin señal: la anulación surte efecto al reconectar.
      this.idpStore.mutar((e) => {
        const x = e.sesiones.find((y) => y.sid === sid)!;
        x.anulacionPendiente = true;
        x.motivoFin = motivo;
      });
      this.bitacoraService.registrar({
        tipo: 'anulacion',
        actor: actor.nombre,
        actorSub: actor.sub || undefined,
        sujeto: id?.nombre,
        sujetoSub: s.sub,
        unidad: id?.unidad,
        dispositivo: s.dispositivo,
        ip: s.ip,
        detalle: `Anulación registrada. El dispositivo está sin señal: surtirá efecto en cuanto recupere la conexión. Motivo: ${motivo}.`,
        resultado: 'ok',
      });
      return;
    }
    this.idpStore.mutar((e) => {
      const x = e.sesiones.find((y) => y.sid === sid)!;
      x.estado = estado;
      x.fin = ahora;
      x.motivoFin = motivo;
      e.codigos = e.codigos.filter((c) => c.sid !== sid);
    });
    const base = {
      actor: actor.nombre,
      actorSub: actor.sub || undefined,
      sujeto: id?.nombre,
      sujetoSub: s.sub,
      unidad: id?.unidad,
      dispositivo: s.dispositivo,
      ip: s.ip,
    };
    const apps = s.clientes.length
      ? ` Se avisó a ${s.clientes.length} ${s.clientes.length === 1 ? 'aplicativo' : 'aplicativos'} para que cierren su sesión local.`
      : '';
    if (estado === 'anulada')
      this.bitacoraService.registrar({ ...base, tipo: 'anulacion', detalle: `Sesión anulada. Motivo: ${motivo}.${apps}`, resultado: 'ok' });
    else
      this.bitacoraService.registrar({
        ...base,
        tipo: 'salida',
        detalle: `${estado === 'vencida' ? 'Sesión vencida' : 'Sesión cerrada'}: ${motivo}.${apps}`,
        resultado: 'ok',
      });
  }

  simularReconexion(sid: string, actor: Actor): void {
    const s = this.sesion(sid);
    if (!s || !s.anulacionPendiente) return;
    this.idpStore.mutar((e) => {
      const x = e.sesiones.find((y) => y.sid === sid)!;
      x.sinSenal = false;
      x.anulacionPendiente = false;
    });
    this.finalizarSesion(sid, 'anulada', `${s.motivoFin ?? 'Anulación'} (aplicada al reconectar)`, actor);
  }

  cerrarSesionGlobal(): { clientes: string[]; persona?: string } {
    const s = this.sesionActual();
    if (!s) return { clientes: [] };
    const id = this.consultaUsuariosService.identidad(s.sub);
    this.finalizarSesion(s.sid, 'cerrada', 'La persona cerró sesión en todo el SGI-PAE', { nombre: id?.nombre ?? 'Persona', sub: s.sub });
    this.cookieSsoStore.fijar(null);
    return { clientes: s.clientes, persona: id?.nombre };
  }

  anularTodas(sub: string, motivo: string, actor: Actor): number {
    const activas = this.idpStore.valor().sesiones.filter((s) => s.sub === sub && s.estado === 'activa');
    for (const s of activas) this.finalizarSesion(s.sid, 'anulada', motivo, actor);
    return activas.length;
  }

  anularSesion(sid: string, motivo: string, actor: Actor): void {
    const s = this.sesion(sid);
    this.finalizarSesion(sid, 'anulada', motivo, actor);
    if (s)
      this.notificacionesService.avisar(
        s.sub,
        'Se cerró una de tus sesiones',
        `Tu sesión en ${s.dispositivo} fue anulada. Motivo: ${motivo}.`,
        'aviso',
        '/cuenta',
      );
  }

  anularSesionesDe(sub: string, motivo: string, actor: Actor): number {
    return this.anularTodas(sub, motivo, actor);
  }
}
