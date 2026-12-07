import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { AccesosService } from '@features/accesos/services/accesos.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AvisosService } from '@features/avisos/services/avisos.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { SolicitudAcceso } from '../models/solicitud.model';

@Injectable({ providedIn: 'root' })
export class SolicitudesService {
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly permisosService = inject(PermisosService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly relojService = inject(RelojService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly avisosService = inject(AvisosService);
  private readonly accesosService = inject(AccesosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly solicitudes = computed(() => [...(this.seguridadStore.valor().solicitudes ?? [])].sort((a, b) => b.creada - a.creada));

  solicitud(id: string): SolicitudAcceso | undefined {
    return this.seguridadStore.valor().solicitudes?.find((s) => s.id === id);
  }

  puedeDecidir(actorSub: string, s: SolicitudAcceso): boolean {
    const i = this.consultaUsuariosService.identidad(s.sub);
    const perfil = this.perfilesService.perfil(s.perfil);
    if (!i || !perfil || s.estado !== 'pendiente') return false;
    if (actorSub === s.sub || actorSub === s.solicitante) return false;
    if (!this.permisosService.puede(actorSub, 'accesos.asignar', i)) return false;
    const c = this.permisosService.contexto(actorSub);
    if (c.rol === 'organizador') return this.responsablesService.delegable(c.delegacion, s.perfil) && c.unidades!.includes(s.ambito);
    if (perfil.privilegiado) return c.rol === 'oficial';
    return true;
  }

  motivoSinDecidir(actorSub: string, s: SolicitudAcceso): string {
    if (s.estado !== 'pendiente' || this.puedeDecidir(actorSub, s)) return '';
    if (s.sub === actorSub) return 'Es para ti: la decide otra persona.';
    if (s.solicitante === actorSub) return 'La pediste tú: la decide otra persona.';
    if (this.perfilesService.perfil(s.perfil)?.privilegiado) return 'La decide el Oficial de seguridad.';
    return 'Está fuera de tu unidad o de los perfiles que puedes dar.';
  }

  problemaAprobar(s: SolicitudAcceso): string {
    const p = this.perfilesService.perfil(s.perfil);
    const i = this.consultaUsuariosService.identidad(s.sub);
    if (!p || !i) return 'El perfil o la persona ya no existe.';
    if (this.consultaAplicativosService.deBaja(p.app)) return `${this.consultaAplicativosService.nombreApp(p.app)} está de baja.`;
    if (i.estado !== 'activa') return `La cuenta de ${i.nombre} no está activa.`;
    if (!p.tipos.includes(i.tipo)) return `Ese perfil no es para ${this.tiposUsuarioService.nombre(i.tipo).toLowerCase()}.`;
    if (this.consultaAccesosService.asignacionesDe(s.sub).some((a) => a.perfil === s.perfil && a.ambito === s.ambito))
      return 'Ya tiene ese acceso.';
    return '';
  }

  solicitudesVisibles(actorSub: string): SolicitudAcceso[] {
    const c = this.permisosService.contexto(actorSub);
    if (c.rol === 'organizador')
      return this.solicitudes().filter(
        (s) => c.unidades!.includes(s.ambito) || c.unidades!.includes(this.consultaUsuariosService.identidad(s.sub)?.unidad ?? ''),
      );
    return c.rol ? this.solicitudes() : [];
  }

  private decisores(s: SolicitudAcceso): string[] {
    const subs = new Set([
      ...this.permisosService.aprobadores(),
      ...this.seguridadStore
        .valor()
        .delegaciones.filter((d) => d.estado === 'vigente')
        .map((d) => d.sub),
    ]);
    return [...subs].filter((sub) => {
      const c = this.permisosService.contexto(sub);
      if (c.rol === 'organizador')
        return (
          c.delegacion?.permisos.asignarAccesos &&
          this.responsablesService.delegable(c.delegacion, s.perfil) &&
          c.unidades!.includes(s.ambito) &&
          sub !== s.sub &&
          sub !== s.solicitante
        );
      return sub !== s.sub && sub !== s.solicitante;
    });
  }

  solicitar(d: { sub: string; perfil: string; ambito: string; justificacion: string }, actor: Actor): SolicitudAcceso {
    const i = this.consultaUsuariosService.identidad(d.sub)!;
    const p = this.perfilesService.perfil(d.perfil)!;
    this.consultaAplicativosService.exigirActivo(p.app);
    const n = (this.seguridadStore.valor().solicitudes?.length ?? 0) + 1;
    const s: SolicitudAcceso = {
      id: `SOL-${String(n).padStart(4, '0')}`,
      ...d,
      solicitante: actor.sub,
      estado: 'pendiente',
      creada: this.relojService.ahora(),
    };
    this.seguridadStore.mutar((e) => (e.solicitudes = [...(e.solicitudes ?? []), s]));
    const app = this.consultaAplicativosService.cliente(p.app)?.nombre ?? p.app;
    const para = actor.sub === d.sub ? '' : ` para ${i.nombre}`;
    this.bitacoraService.registrar({
      tipo: 'solicitud_acceso',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: i.nombre,
      sujetoSub: i.sub,
      unidad: i.unidad,
      aplicativo: p.app,
      ip: IP_LOCAL,
      detalle: `Pidió${para} el perfil ${p.nombre} en ${app}, ámbito ${d.ambito}. Motivo: ${d.justificacion}`,
      antes: '—',
      despues: 'pendiente',
      resultado: 'ok',
    });
    this.avisosService.avisarEvento(
      'solicitud_nueva',
      this.decisores(s),
      'Una solicitud de acceso espera tu decisión',
      `${i.nombre} pide ${p.nombre} en ${app}, para ${d.ambito}.`,
      'info',
      '/admin/solicitudes',
    );
    return s;
  }

  aprobarSolicitud(id: string, comentario: string, actor: Actor): void {
    const s = this.solicitud(id)!;
    const problema = this.motivoSinDecidir(actor.sub, s) || this.problemaAprobar(s);
    if (problema) throw new Error(problema);
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    const aid = this.accesosService.asignar(s.sub, s.perfil, s.ambito, actor, { origen: 'solicitud', solicitud: s.id });
    this.cerrarSolicitud(id, { estado: 'aprobada', comentario, asignacion: aid }, actor);
    const p = this.perfilesService.perfil(s.perfil);
    const i = this.consultaUsuariosService.identidad(s.sub);
    this.bitacoraService.registrar({
      tipo: 'solicitud_acceso',
      actor: actor.nombre + como,
      actorSub: actor.sub,
      sujeto: i?.nombre,
      sujetoSub: s.sub,
      unidad: i?.unidad,
      aplicativo: p?.app,
      ip: IP_LOCAL,
      detalle: `Aprobó la solicitud ${s.id}: perfil ${p?.nombre} en ${s.ambito}.${comentario ? ` Comentario: ${comentario}` : ''}`,
      antes: 'pendiente',
      despues: 'aprobada',
      resultado: 'ok',
    });
    this.avisarResultado(s, true, comentario);
  }

  rechazarSolicitud(id: string, motivo: string, actor: Actor): void {
    const s = this.solicitud(id)!;
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    this.cerrarSolicitud(id, { estado: 'rechazada', comentario: motivo }, actor);
    const p = this.perfilesService.perfil(s.perfil);
    const i = this.consultaUsuariosService.identidad(s.sub);
    this.bitacoraService.registrar({
      tipo: 'solicitud_acceso',
      actor: actor.nombre + como,
      actorSub: actor.sub,
      sujeto: i?.nombre,
      sujetoSub: s.sub,
      unidad: i?.unidad,
      aplicativo: p?.app,
      ip: IP_LOCAL,
      detalle: `Rechazó la solicitud ${s.id}: perfil ${p?.nombre} en ${s.ambito}. Motivo: ${motivo}`,
      antes: 'pendiente',
      despues: 'rechazada',
      resultado: 'ok',
    });
    this.avisarResultado(s, false, motivo);
  }

  cancelarSolicitud(id: string, actor: Actor): void {
    const s = this.solicitud(id);
    if (!s || s.estado !== 'pendiente' || (actor.sub !== s.solicitante && actor.sub !== s.sub)) return;
    this.cerrarSolicitud(id, { estado: 'cancelada', comentario: 'Cancelada por quien la pidió.' }, actor);
    const i = this.consultaUsuariosService.identidad(s.sub);
    this.bitacoraService.registrar({
      tipo: 'solicitud_acceso',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: i?.nombre,
      sujetoSub: s.sub,
      unidad: i?.unidad,
      aplicativo: this.perfilesService.perfil(s.perfil)?.app,
      ip: IP_LOCAL,
      detalle: `Canceló la solicitud ${s.id}.`,
      antes: 'pendiente',
      despues: 'cancelada',
      resultado: 'ok',
    });
  }

  anularSolicitud(id: string, motivo: string, actor: Actor): void {
    const s = this.solicitud(id);
    if (!s || s.estado !== 'pendiente') return;
    this.cerrarSolicitud(id, { estado: 'cancelada', comentario: `${motivo}.` }, actor);
    const i = this.consultaUsuariosService.identidad(s.sub);
    const p = this.perfilesService.perfil(s.perfil);
    this.bitacoraService.registrar({
      tipo: 'solicitud_acceso',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: i?.nombre,
      sujetoSub: s.sub,
      unidad: i?.unidad,
      aplicativo: p?.app,
      ip: IP_LOCAL,
      detalle: `Se canceló la solicitud ${s.id} (${p?.nombre} en ${s.ambito}). Motivo: ${motivo}.`,
      antes: 'pendiente',
      despues: 'cancelada',
      resultado: 'ok',
    });
    const avisar = [...new Set([s.sub, s.solicitante])].filter(
      (x) => x !== actor.sub && this.consultaUsuariosService.identidad(x)?.estado === 'activa',
    );
    this.avisosService.avisarEvento(
      'solicitud_resultado',
      avisar,
      'Se canceló una solicitud de acceso',
      `${p?.nombre} en ${s.ambito}. Motivo: ${motivo}.`,
      'aviso',
      '/solicitudes',
    );
  }

  private cerrarSolicitud(id: string, cambios: Partial<SolicitudAcceso>, actor: Actor): void {
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    this.seguridadStore.mutar((e) => {
      const x = e.solicitudes?.find((y) => y.id === id);
      if (x)
        Object.assign(x, cambios, { decidida: this.relojService.ahora(), decididaPor: actor.nombre + como, decididaPorSub: actor.sub });
    });
  }

  private avisarResultado(s: SolicitudAcceso, ok: boolean, texto: string): void {
    const p = this.perfilesService.perfil(s.perfil);
    const msg = `${p?.nombre} en ${s.ambito}.${texto ? ` ${ok ? 'Comentario' : 'Motivo'}: ${texto}` : ''}`;
    this.avisosService.avisarEvento(
      'solicitud_resultado',
      [...new Set([s.sub, s.solicitante])],
      ok ? 'Tu solicitud de acceso fue aprobada' : 'Tu solicitud de acceso fue rechazada',
      msg,
      ok ? 'ok' : 'aviso',
      '/solicitudes',
    );
  }
}
