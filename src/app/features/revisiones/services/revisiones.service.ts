import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { Asignacion } from '@features/accesos/models/asignacion.model';
import { AccesosService } from '@features/accesos/services/accesos.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ReglasAccesoService } from '@features/accesos/services/reglas-acceso.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AvisosService } from '@features/avisos/services/avisos.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { DecisionRevision, ItemRevision, RevisionAccesos } from '../models/revision.model';
import { ambitoDe } from '@features/responsables/utils/ambito.util';

@Injectable({ providedIn: 'root' })
export class RevisionesService {
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly relojService = inject(RelojService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly reglasAccesoService = inject(ReglasAccesoService);
  private readonly avisosService = inject(AvisosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly accesosService = inject(AccesosService);

  readonly revisiones = computed(() => [...(this.seguridadStore.valor().revisiones ?? [])].sort((a, b) => b.creada - a.creada));

  revision(id: string): RevisionAccesos | undefined {
    return this.seguridadStore.valor().revisiones?.find((r) => r.id === id);
  }

  revisorDe(a: Asignacion, creadorSub: string, excluir?: string): string | undefined {
    const i = this.consultaUsuariosService.identidad(a.sub);
    const p = this.perfilesService.perfil(a.perfil);
    if (!i || !p) return undefined;
    const oficiales = this.consultaAccesosService.conPerfil('p-seg-oficial');
    const admins = this.consultaAccesosService.conPerfil('p-seg-admin');
    const sirve = (s: string) => s !== a.sub && s !== excluir && this.consultaUsuariosService.identidad(s)?.estado === 'activa';
    if (p.privilegiado || p.app === 'consola') return [creadorSub, ...oficiales, ...admins].find(sirve);
    const ahora = this.relojService.ahora();
    const org = this.seguridadStore
      .valor()
      .delegaciones.find(
        (d) =>
          d.estado === 'vigente' &&
          d.hasta > ahora &&
          ambitoDe(d).includes(i.unidad) &&
          d.permisos.asignarAccesos &&
          sirve(d.sub) &&
          this.responsablesService.delegable(d, a.perfil),
      );
    if (org) return org.sub;
    return [...admins.filter((s) => s !== creadorSub), creadorSub, ...oficiales].find(sirve);
  }

  papelDe(sub: string): string {
    const d = this.responsablesService.delegacionDe(sub);
    if (d) return `Responsable de accesos · ${d.unidad}`;
    if (this.consultaAccesosService.conPerfil('p-seg-oficial').includes(sub)) return 'Oficial de seguridad';
    if (this.consultaAccesosService.conPerfil('p-seg-admin').includes(sub)) return 'Administrador de accesos';
    return this.consultaUsuariosService.identidad(sub)?.cargo ?? '';
  }

  planRevision(unidades: string[], apps: string[], creadorSub: string): ItemRevision[] {
    const ahora = this.relojService.ahora();
    return this.seguridadStore
      .valor()
      .asignaciones.filter((a) => !a.hasta || a.hasta > ahora)
      .flatMap((a) => {
        const i = this.consultaUsuariosService.identidad(a.sub);
        const p = this.perfilesService.perfil(a.perfil);
        if (!i || !p || !this.reglasAccesoService.enGrupo(i, [], unidades) || (apps.length && !apps.includes(p.app))) return [];
        const revisor = this.revisorDe(a, creadorSub);
        return revisor ? [{ aid: a.id, sub: a.sub, perfil: a.perfil, ambito: a.ambito, revisor }] : [];
      });
  }

  estadoItem(it: ItemRevision): DecisionRevision | 'pendiente' | 'ya_no_existe' {
    if (it.decision) return it.decision;
    return this.consultaAccesosService.asignacion(it.aid) ? 'pendiente' : 'ya_no_existe';
  }

  porRevisarDe(sub: string): { revision: RevisionAccesos; items: ItemRevision[] }[] {
    return this.revisiones()
      .filter((r) => r.estado === 'abierta')
      .map((r) => ({ revision: r, items: r.items.filter((it) => it.revisor === sub && this.estadoItem(it) === 'pendiente') }))
      .filter((x) => x.items.length);
  }

  iniciarRevision(
    d: { nombre: string; unidades: string[]; apps: string[]; dias: number; siNoResponde: DecisionRevision },
    actor: Actor,
  ): RevisionAccesos {
    const ahora = this.relojService.ahora();
    const id = `RV-${String((this.seguridadStore.valor().revisiones?.length ?? 0) + 1).padStart(2, '0')}`;
    const items = this.planRevision(d.unidades, d.apps, actor.sub);
    const r: RevisionAccesos = {
      id,
      nombre: d.nombre,
      unidades: d.unidades,
      apps: d.apps,
      limite: ahora + d.dias * 86_400_000,
      siNoResponde: d.siNoResponde,
      creada: ahora,
      creadaPor: actor.nombre,
      creadaPorSub: actor.sub,
      estado: 'abierta',
      items,
    };
    this.seguridadStore.mutar((e) => (e.revisiones = [...(e.revisiones ?? []), r]));
    const f = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(r.limite);
    const porRevisor = new Map<string, number>();
    for (const it of items) porRevisor.set(it.revisor, (porRevisor.get(it.revisor) ?? 0) + 1);
    for (const [sub, n] of porRevisor)
      this.avisosService.avisarEvento(
        'revision',
        [sub],
        `Tienes ${n} ${n === 1 ? 'acceso' : 'accesos'} por revisar`,
        `${d.nombre} (${id}). Plazo: ${f}. Confirma si tu gente aún los necesita.`,
        'info',
        '/admin/revisiones',
      );
    const alcance = `${d.unidades.join(', ') || 'todas las unidades'}; ${d.apps.length ? d.apps.map((x) => this.consultaAplicativosService.nombreApp(x)).join(', ') : 'todos los aplicativos'}`;
    this.bitacoraService.registrar({
      tipo: 'revision_accesos',
      actor: actor.nombre,
      actorSub: actor.sub,
      ip: IP_LOCAL,
      detalle: `Abrió la revisión de accesos ${id} ${d.nombre}: ${items.length === 1 ? '1 acceso' : `${items.length} accesos`} a cargo de ${porRevisor.size === 1 ? '1 persona' : `${porRevisor.size} personas`} (${alcance}). Plazo: ${f}. Si nadie responde, el acceso ${d.siNoResponde === 'quitar' ? 'se quita' : 'se mantiene'}.`,
      antes: '—',
      despues: 'abierta',
      resultado: 'ok',
    });
    return r;
  }

  decidirRevision(id: string, decisiones: Record<string, DecisionRevision>, actor: Actor): { mantener: number; quitar: number } {
    const r = this.revision(id)!;
    const ahora = this.relojService.ahora();
    const validos = r.items.filter((it) => it.revisor === actor.sub && decisiones[it.aid] && this.estadoItem(it) === 'pendiente');
    const como = actor.comoOrganizador ? ` (como responsable de accesos de ${actor.comoOrganizador})` : '';
    for (const it of validos)
      if (decisiones[it.aid] === 'quitar') this.accesosService.quitar(it.aid, actor, `revisión de accesos ${id}: ya no lo necesita.`);
    this.seguridadStore.mutar((e) => {
      const x = e.revisiones!.find((y) => y.id === id)!;
      for (const it of x.items)
        if (validos.some((v) => v.aid === it.aid))
          Object.assign(it, { decision: decisiones[it.aid], decidido: ahora, decididoPor: actor.nombre + como });
    });
    const quitar = validos.filter((it) => decisiones[it.aid] === 'quitar').length;
    const mantener = validos.length - quitar;
    this.bitacoraService.registrar({
      tipo: 'revision_accesos',
      actor: actor.nombre + como,
      actorSub: actor.sub,
      ip: IP_LOCAL,
      detalle: `Revisó ${validos.length} ${validos.length === 1 ? 'acceso' : 'accesos'} en ${id}: mantiene ${mantener}, quita ${quitar}.`,
      resultado: 'ok',
    });
    return { mantener, quitar };
  }

  recordarRevision(id: string): number {
    const r = this.revision(id)!;
    const faltan = new Map<string, number>();
    for (const it of r.items) if (this.estadoItem(it) === 'pendiente') faltan.set(it.revisor, (faltan.get(it.revisor) ?? 0) + 1);
    const f = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(r.limite);
    for (const [sub, n] of faltan)
      this.avisosService.avisarEvento(
        'revision',
        [sub],
        `Recordatorio: te faltan ${n} ${n === 1 ? 'acceso' : 'accesos'} por revisar`,
        `${r.nombre} (${r.id}). Plazo: ${f}.`,
        'aviso',
        '/admin/revisiones',
      );
    return faltan.size;
  }

  cerrarRevision(id: string, motivo: string, actor: Actor): { sinRespuesta: number; quitados: number } {
    const r = this.revision(id)!;
    const pendientes = r.items.filter((it) => this.estadoItem(it) === 'pendiente');
    if (r.siNoResponde === 'quitar')
      for (const it of pendientes)
        this.accesosService.quitar(it.aid, actor, `revisión de accesos ${id}: nadie confirmó que lo necesita antes del plazo.`);
    const ahora = this.relojService.ahora();
    this.seguridadStore.mutar((e) => {
      const x = e.revisiones!.find((y) => y.id === id)!;
      x.estado = 'cerrada';
      x.cerrada = ahora;
      x.cerradaPor = actor.nombre;
      for (const it of x.items)
        if (pendientes.some((p) => p.aid === it.aid))
          Object.assign(it, { decision: r.siNoResponde, sinRespuesta: true, decidido: ahora, decididoPor: 'Cierre de la revisión' });
    });
    const c = this.revision(id)!.items;
    const mant = c.filter((it) => it.decision === 'mantener').length;
    const quit = c.filter((it) => it.decision === 'quitar').length;
    this.bitacoraService.registrar({
      tipo: 'revision_accesos',
      actor: actor.nombre,
      actorSub: actor.sub,
      ip: IP_LOCAL,
      detalle: `Cerró la revisión ${id}: ${mant} accesos se mantienen y ${quit} se quitaron. ${pendientes.length ? `${pendientes.length} no se revisaron a tiempo y ${r.siNoResponde === 'quitar' ? 'se quitaron' : 'se mantienen como no revisados'}.` : 'Todo se revisó a tiempo.'} Motivo: ${motivo}`,
      antes: 'abierta',
      despues: 'cerrada',
      resultado: 'ok',
    });
    return { sinRespuesta: pendientes.length, quitados: r.siNoResponde === 'quitar' ? pendientes.length : 0 };
  }

  reasignarRevisiones(sub: string, actor: Actor, porque: string, o: { comoRevisor: boolean; comoPersona: boolean }): number {
    const persona = this.consultaUsuariosService.identidad(sub);
    const plan: { rev: string; aid: string; antes: string; revisor: string }[] = [];
    for (const r of this.revisiones().filter((x) => x.estado === 'abierta')) {
      for (const it of r.items) {
        const a = this.consultaAccesosService.asignacion(it.aid);
        if (!a || it.decision) continue;
        let nuevo: string | undefined;
        if (o.comoRevisor && it.revisor === sub) nuevo = this.revisorDe(a, r.creadaPorSub, sub);
        else if (o.comoPersona && it.sub === sub && persona) {
          const d = this.responsablesService.delegacionDe(it.revisor);
          if (d && !ambitoDe(d).includes(persona.unidad)) nuevo = this.revisorDe(a, r.creadaPorSub);
        }
        if (nuevo && nuevo !== it.revisor) plan.push({ rev: r.id, aid: it.aid, antes: it.revisor, revisor: nuevo });
      }
    }
    if (!plan.length) return 0;
    this.seguridadStore.mutar((e) => {
      for (const x of plan) {
        const it = e.revisiones?.find((r) => r.id === x.rev)?.items.find((y) => y.aid === x.aid);
        if (it) it.revisor = x.revisor;
      }
    });
    const porRevisor = new Map<string, number>();
    for (const x of plan) porRevisor.set(x.revisor, (porRevisor.get(x.revisor) ?? 0) + 1);
    for (const [s, n] of porRevisor)
      this.avisosService.avisarEvento(
        'revision',
        [s],
        `Te pasaron ${n} ${n === 1 ? 'acceso' : 'accesos'} por revisar`,
        `Porque ${porque}.`,
        'info',
        '/admin/revisiones',
      );
    const a = [...porRevisor].map(([s, n]) => `${n} a ${this.consultaUsuariosService.identidad(s)?.nombre ?? s}`).join(', ');
    this.bitacoraService.registrar({
      tipo: 'revision_accesos',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: persona?.nombre,
      sujetoSub: sub,
      unidad: persona?.unidad,
      ip: IP_LOCAL,
      detalle: `Pasaron a otra persona ${plan.length === 1 ? '1 acceso' : `${plan.length} accesos`} por revisar (${a}) porque ${porque}.`,
      resultado: 'ok',
    });
    return plan.length;
  }
}
