import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { UsuariosService } from '@features/usuarios/services/usuarios.service';
import { Asignacion, OrigenAcceso } from '../models/asignacion.model';
import { ReglaAcceso } from '../models/regla-acceso.model';
import { ConsultaAccesosService } from './consulta-accesos.service';

@Injectable({ providedIn: 'root' })
export class AccesosService {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly relojService = inject(RelojService);
  private readonly usuariosService = inject(UsuariosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly permisosService = inject(PermisosService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  asignar(
    sub: string,
    perfil: string,
    ambito: string,
    actor: Actor,
    extra: { regla?: string; hasta?: number; origen?: OrigenAcceso; solicitud?: string; reemplazo?: Asignacion['reemplazo'] } = {},
  ): string {
    const id = this.consultaUsuariosService.identidad(sub)!;
    const p = this.perfilesService.perfil(perfil)!;
    this.consultaAplicativosService.exigirActivo(p.app);
    const n = this.seguridadStore.valor().asignaciones.length + 1;
    const aid = `A-${String(n).padStart(3, '0')}-${Math.random().toString(36).slice(2, 6)}`;
    const origen: OrigenAcceso = extra.origen ?? (extra.regla ? 'grupo' : 'directo');
    this.seguridadStore.mutar((e) =>
      e.asignaciones.push({
        id: aid,
        sub,
        perfil,
        ambito,
        desde: this.relojService.ahora(),
        otorgadoPor: actor.nombre,
        origen,
        ...(extra.regla ? { regla: extra.regla } : {}),
        ...(extra.hasta ? { hasta: extra.hasta } : {}),
        ...(extra.solicitud ? { solicitud: extra.solicitud } : {}),
        ...(extra.reemplazo ? { reemplazo: extra.reemplazo } : {}),
      }),
    );
    if (p.privilegiado) this.usuariosService.fijarExigeAutenticador(sub, true);
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    const fin = extra.hasta ? ` Vence el ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(extra.hasta)}.` : '';
    const regla =
      origen === 'cargo'
        ? ` Le llegó por su cargo (${id.cargo}).`
        : extra.regla
          ? ` Le llegó por su grupo (${extra.regla}).`
          : extra.reemplazo
            ? ` Reemplaza temporalmente a ${this.consultaUsuariosService.identidad(extra.reemplazo.titular)?.nombre ?? 'su titular'}.`
            : '';
    this.bitacoraService.registrar({
      tipo: 'acceso_perfil',
      actor: actor.nombre + como,
      actorSub: actor.sub,
      sujeto: id.nombre,
      sujetoSub: sub,
      unidad: id.unidad,
      aplicativo: p.app,
      ip: IP_LOCAL,
      detalle: `Le dio el perfil ${p.nombre} en ${ambito}.${fin}${regla}${p.privilegiado ? ' Es un perfil del sistema de seguridad: desde ahora se le exige aplicación autenticadora.' : ''}`,
      antes: '—',
      despues: p.nombre,
      resultado: 'ok',
    });
    return aid;
  }

  quitar(asignacionId: string, actor: Actor, motivo?: string): void {
    const a = this.seguridadStore.valor().asignaciones.find((x) => x.id === asignacionId);
    if (!a) return;
    const id = this.consultaUsuariosService.identidad(a.sub)!;
    const p = this.perfilesService.perfil(a.perfil)!;
    for (const r of this.seguridadStore.valor().asignaciones.filter((x) => x.reemplazo?.aid === asignacionId))
      this.quitar(r.id, actor, `Se quitó el acceso del titular, ${id.nombre}.`);
    this.seguridadStore.mutar((e) => (e.asignaciones = e.asignaciones.filter((x) => x.id !== asignacionId)));
    if (p.privilegiado && !this.consultaAccesosService.esPrivilegiada(a.sub)) this.usuariosService.fijarExigeAutenticador(a.sub, false);
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    this.bitacoraService.registrar({
      tipo: 'acceso_perfil',
      actor: actor.nombre + como,
      actorSub: actor.sub,
      sujeto: id.nombre,
      sujetoSub: a.sub,
      unidad: id.unidad,
      aplicativo: p.app,
      ip: IP_LOCAL,
      detalle: `Le quitó el perfil ${p.nombre} en ${a.ambito}. Su siguiente acción en ese aplicativo se niega aunque su credencial siga vigente.${motivo ? ` Motivo: ${motivo}` : ''}`,
      antes: p.nombre,
      despues: '—',
      resultado: 'ok',
    });
  }

  renovarAcceso(aid: string, hasta: number | undefined, motivo: string, actor: Actor): void {
    const a = this.seguridadStore.valor().asignaciones.find((x) => x.id === aid)!;
    const id = this.consultaUsuariosService.identidad(a.sub);
    const p = this.perfilesService.perfil(a.perfil);
    const f = (t?: number) => (t ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(t) : 'sin fecha de fin');
    this.seguridadStore.mutar((e) => {
      const x = e.asignaciones.find((y) => y.id === aid)!;
      if (hasta) x.hasta = hasta;
      else delete x.hasta;
    });
    this.bitacoraService.registrar({
      tipo: 'acceso_perfil',
      actor: actor.nombre + (actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : ''),
      actorSub: actor.sub,
      sujeto: id?.nombre,
      sujetoSub: a.sub,
      unidad: id?.unidad,
      aplicativo: p?.app,
      ip: IP_LOCAL,
      detalle: `Renovó el perfil ${p?.nombre ?? a.perfil} en ${a.ambito}: ahora vence ${hasta ? 'el ' + f(hasta) : 'nunca (sin fecha de fin)'}. Motivo: ${motivo}.`,
      antes: f(a.hasta),
      despues: f(hasta),
      resultado: 'ok',
    });
  }

  revisarDestinos(
    perfilId: string,
    subs: string[],
    ambito: string,
    actorSub: string,
  ): { sub: string; ambito: string; estado: 'dar' | 'ya' | 'no'; motivo?: string }[] {
    const p = this.perfilesService.perfil(perfilId);
    const c = this.permisosService.contexto(actorSub);
    return subs.map((sub) => {
      const i = this.consultaUsuariosService.identidad(sub);
      const amb = ambito === 'propia' ? (i ? ambitoDe(i.unidad) : '') : ambito;
      if (!i || !p) return { sub, ambito: amb, estado: 'no' as const, motivo: 'No existe' };
      if (this.consultaAplicativosService.deBaja(p.app)) return { sub, ambito: amb, estado: 'no' as const, motivo: 'Aplicativo de baja' };
      if (i.estado === 'baja') return { sub, ambito: amb, estado: 'no' as const, motivo: 'Dada de baja' };
      if (i.estado === 'suspendida') return { sub, ambito: amb, estado: 'no' as const, motivo: 'Cuenta suspendida' };
      if (!p.tipos.includes(i.tipo))
        return { sub, ambito: amb, estado: 'no' as const, motivo: `El perfil no es para ${this.tiposUsuarioService.nombre(i.tipo)}` };
      if (c.rol === 'organizador' && (!this.permisosService.alcanza(actorSub, i) || !c.unidades!.includes(amb)))
        return { sub, ambito: amb, estado: 'no' as const, motivo: 'Fuera de tu unidad' };
      if (c.rol === 'organizador' && !this.responsablesService.delegable(c.delegacion, perfilId))
        return { sub, ambito: amb, estado: 'no' as const, motivo: 'No está entre los perfiles que puedes dar' };
      if (sub === actorSub) return { sub, ambito: amb, estado: 'no' as const, motivo: 'No puedes darte acceso a ti' };
      if (this.consultaAccesosService.asignacionesDe(sub).some((a) => a.perfil === perfilId && a.ambito === amb))
        return { sub, ambito: amb, estado: 'ya' as const };
      return { sub, ambito: amb, estado: 'dar' as const };
    });
  }

  darAccesos(
    d: {
      perfil: string;
      subs: string[];
      ambito: string;
      hasta?: number;
      motivo: string;
      grupo?: { tipos: TipoUsuarioId[]; unidades: string[]; automatica: boolean };
    },
    actor: Actor,
  ): { dados: number; regla?: string } {
    const p = this.perfilesService.perfil(d.perfil)!;
    if (p.privilegiado) throw new Error('Los perfiles del sistema de seguridad se dan uno por uno.');
    const c = this.permisosService.contexto(actor.sub);
    if (c.rol === 'organizador' && !this.responsablesService.delegable(c.delegacion, d.perfil))
      throw new Error(`Tu permiso de responsable no incluye ${p.nombre}.`);
    if (c.rol === 'organizador' && d.grupo && (!d.grupo.unidades.length || d.grupo.unidades.some((u) => !c.unidades!.includes(u))))
      throw new Error('Solo puedes dar accesos a grupos de tu unidad.');
    const destinos = this.revisarDestinos(d.perfil, d.subs, d.ambito, actor.sub).filter((x) => x.estado === 'dar');
    let regla: string | undefined;
    if (d.grupo) {
      regla = `R-${String((this.seguridadStore.valor().reglas ?? []).length + 1).padStart(2, '0')}`;
      const r: ReglaAcceso = {
        id: regla,
        perfil: d.perfil,
        tipos: d.grupo.tipos,
        unidades: d.grupo.unidades,
        ambito: d.ambito,
        automatica: d.grupo.automatica,
        ...(d.hasta ? { hasta: d.hasta } : {}),
        motivo: d.motivo,
        creada: this.relojService.ahora(),
        creadaPor: actor.nombre,
        estado: 'vigente',
      };
      this.seguridadStore.mutar((e) => (e.reglas = [...(e.reglas ?? []), r]));
    }
    for (const x of destinos) this.asignar(x.sub, d.perfil, x.ambito, actor, { regla, hasta: d.hasta });
    const app = this.consultaAplicativosService.nombreApp(p.app);
    const quien = d.grupo
      ? `${this.tiposUsuarioService.nombres(d.grupo.tipos) || 'todos los tipos'} de ${d.grupo.unidades.join(', ') || 'todas las unidades'}`
      : `${d.subs.length} persona${d.subs.length === 1 ? '' : 's'} elegida${d.subs.length === 1 ? '' : 's'}`;
    if (destinos.length > 1 || d.grupo)
      this.bitacoraService.registrar({
        tipo: 'regla_acceso',
        actor: actor.nombre + (actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : ''),
        actorSub: actor.sub,
        aplicativo: p.app,
        ip: IP_LOCAL,
        detalle: `Dio el perfil ${p.nombre} de ${app} a ${destinos.length} personas a la vez (${quien}).${regla ? ` Acceso a un grupo ${regla}${d.grupo?.automatica ? ', también para quienes lleguen después' : ''}.` : ''}${d.hasta ? ` Vence el ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(d.hasta)}.` : ''} Motivo: ${d.motivo}`,
        resultado: 'ok',
      });
    return { dados: destinos.length, regla };
  }

  darVariosAccesos(
    d: {
      perfiles: string[];
      subs: string[];
      ambito: string;
      hasta?: number;
      motivo: string;
      grupo?: { tipos: TipoUsuarioId[]; unidades: string[]; automatica: boolean };
    },
    actor: Actor,
  ): { dados: number; personas: number; reglas: string[] } {
    const perfiles = [...new Set(d.perfiles)];
    if (!perfiles.length) throw new Error('Elige al menos un perfil.');
    const c = this.permisosService.contexto(actor.sub);
    if (!c.permisos.has('accesos.asignar')) throw new Error('No tienes permiso para dar accesos.');
    for (const id of perfiles) {
      const p = this.perfilesService.perfil(id);
      if (!p) throw new Error('Uno de los perfiles ya no existe.');
      if (p.privilegiado) throw new Error('Los perfiles del sistema de seguridad se dan uno por uno.');
      if (c.rol === 'organizador' && !this.responsablesService.delegable(c.delegacion, id))
        throw new Error(`Tu delegación no te permite dar ${p.nombre}.`);
    }
    const reciben = new Set(
      perfiles.flatMap((id) =>
        this.revisarDestinos(id, d.subs, d.ambito, actor.sub)
          .filter((x) => x.estado === 'dar')
          .map((x) => x.sub),
      ),
    );
    let dados = 0;
    const reglas: string[] = [];
    for (const id of perfiles) {
      const r = this.darAccesos({ ...d, perfil: id }, actor);
      dados += r.dados;
      if (r.regla) reglas.push(r.regla);
    }
    return { dados, personas: reciben.size, reglas };
  }
}
