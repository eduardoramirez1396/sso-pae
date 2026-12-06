import { computed, inject, Injectable } from '@angular/core';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { PerfilCatalogo } from '@features/aplicativos/models/perfil-catalogo.model';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Asignacion, OrigenAcceso } from '../models/asignacion.model';
import { ReglaAcceso } from '../models/regla-acceso.model';

@Injectable({ providedIn: 'root' })
export class ConsultaAccesosService {
  private readonly relojService = inject(RelojService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);

  readonly reglas = computed(() => [...(this.seguridadStore.valor().reglas ?? [])].sort((a, b) => b.creada - a.creada));

  asignacionesDe(sub: string): Asignacion[] {
    const ahora = this.relojService.ahora();
    return this.seguridadStore.valor().asignaciones.filter((a) => a.sub === sub && (!a.hasta || a.hasta > ahora));
  }

  asignacion(id: string): Asignacion | undefined {
    return this.seguridadStore.valor().asignaciones.find((a) => a.id === id);
  }

  accesosConEstado(): (Asignacion & { vigencia: 'vigente' | 'por_vencer' | 'vencido' })[] {
    const ahora = this.relojService.ahora();
    return this.seguridadStore.valor().asignaciones.map((a) => ({
      ...a,
      vigencia:
        !a.hasta || a.hasta - ahora > 15 * 86_400_000
          ? ('vigente' as const)
          : a.hasta > ahora
            ? ('por_vencer' as const)
            : ('vencido' as const),
    }));
  }

  esPrivilegiada(sub: string): boolean {
    return this.asignacionesDe(sub).some((a) => this.perfilesService.perfil(a.perfil)?.privilegiado);
  }

  appsDe(sub: string): { app: string; perfiles: PerfilCatalogo[]; ambitos: string[] }[] {
    const mapa = new Map<string, { app: string; perfiles: PerfilCatalogo[]; ambitos: string[] }>();
    for (const a of this.asignacionesDe(sub)) {
      const p = this.perfilesService.perfil(a.perfil);
      if (!p) continue;
      const x = mapa.get(p.app) ?? { app: p.app, perfiles: [], ambitos: [] };
      x.perfiles.push(p);
      if (!x.ambitos.includes(a.ambito)) x.ambitos.push(a.ambito);
      mapa.set(p.app, x);
    }
    const orden = this.consultaAplicativosService.clientes().map((c) => c.clientId);
    const pos = (app: string) => (orden.includes(app) ? orden.indexOf(app) : orden.length);
    return [...mapa.values()].sort((a, b) => pos(a.app) - pos(b.app));
  }

  personasCon(app: string): Asignacion[] {
    return this.seguridadStore.valor().asignaciones.filter((a) => this.perfilesService.perfil(a.perfil)?.app === app);
  }

  regla(id: string): ReglaAcceso | undefined {
    return this.reglas().find((r) => r.id === id);
  }

  accesosDeRegla(id: string): Asignacion[] {
    return this.seguridadStore.valor().asignaciones.filter((a) => a.regla === id);
  }

  conPerfil(perfil: string): string[] {
    const ahora = this.relojService.ahora();
    return [
      ...new Set(
        this.seguridadStore
          .valor()
          .asignaciones.filter((a) => a.perfil === perfil && (!a.hasta || a.hasta > ahora))
          .map((a) => a.sub),
      ),
    ].filter((sub) => this.consultaUsuariosService.identidad(sub)?.estado === 'activa');
  }

  origenDe(a: Asignacion): { tipo: OrigenAcceso; texto: string; detalle: string } {
    if (a.reemplazo)
      return {
        tipo: 'reemplazo',
        texto: 'Reemplazo',
        detalle: `de ${this.consultaUsuariosService.identidad(a.reemplazo.titular)?.nombre ?? 'su titular'}`,
      };
    const r = a.regla ? this.regla(a.regla) : undefined;
    if (r?.cargos?.length || a.origen === 'cargo')
      return {
        tipo: 'cargo',
        texto: 'Por cargo',
        detalle: r?.cargos?.join(', ') ?? this.consultaUsuariosService.identidad(a.sub)?.cargo ?? '',
      };
    if (a.regla) return { tipo: 'grupo', texto: 'Por grupo', detalle: `Acceso a un grupo ${a.regla}` };
    const s = a.solicitud
      ? this.seguridadStore.valor().solicitudes?.find((x) => x.id === a.solicitud)
      : this.seguridadStore.valor().solicitudes?.find((x) => x.asignacion === a.id);
    if (s) return { tipo: 'solicitud', texto: 'Por solicitud', detalle: `${s.id} · aprobó ${s.decididaPor ?? a.otorgadoPor}` };
    return {
      tipo: 'directo',
      texto: a.otorgadoPor === 'Carga inicial' ? 'Carga inicial' : 'Asignación directa',
      detalle: `por ${a.otorgadoPor}`,
    };
  }
}
