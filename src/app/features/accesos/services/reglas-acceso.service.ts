import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { AccesosService } from './accesos.service';
import { ConsultaAccesosService } from './consulta-accesos.service';

@Injectable({ providedIn: 'root' })
export class ReglasAccesoService {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly relojService = inject(RelojService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly accesosService = inject(AccesosService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly bitacoraService = inject(BitacoraService);

  enGrupo(i: Identidad, tipos: TipoUsuarioId[], unidades: string[], cargos?: string[]): boolean {
    return (
      (!tipos.length || tipos.includes(i.tipo)) &&
      (!unidades.length || unidades.includes(i.unidad) || unidades.includes(ambitoDe(i.unidad))) &&
      (!cargos?.length || cargos.includes(i.cargo))
    );
  }

  personasDelGrupo(tipos: TipoUsuarioId[], unidades: string[]): Identidad[] {
    return this.consultaUsuariosService.identidades().filter((i) => i.estado !== 'baja' && this.enGrupo(i, tipos, unidades));
  }

  aplicarReglas(sub: string, actor: Actor, app?: string): number {
    const i = this.consultaUsuariosService.identidad(sub);
    if (!i) return 0;
    const ahora = this.relojService.ahora();
    let n = 0;
    for (const r of this.consultaAccesosService
      .reglas()
      .filter((x) => x.estado === 'vigente' && x.automatica && (!x.hasta || x.hasta > ahora))) {
      if (!this.enGrupo(i, r.tipos, r.unidades, r.cargos) || !this.perfilesService.perfil(r.perfil)?.tipos.includes(i.tipo)) continue;
      const suApp = this.perfilesService.perfil(r.perfil)!.app;
      if (this.consultaAplicativosService.deBaja(suApp) || (app && app !== suApp)) continue;
      const amb = r.ambito === 'propia' ? ambitoDe(i.unidad) : r.ambito;
      if (this.consultaAccesosService.asignacionesDe(sub).some((a) => a.perfil === r.perfil && a.ambito === amb)) continue;
      this.accesosService.asignar(sub, r.perfil, amb, actor, { regla: r.id, hasta: r.hasta, origen: r.cargos?.length ? 'cargo' : 'grupo' });
      n++;
    }
    return n;
  }

  reglasQueLlegan(sub: string): { perfil: string; ambito: string }[] {
    const i = this.consultaUsuariosService.identidad(sub);
    if (!i) return [];
    const ahora = this.relojService.ahora();
    const tiene = this.consultaAccesosService.asignacionesDe(sub);
    const l: { perfil: string; ambito: string }[] = [];
    for (const r of this.consultaAccesosService
      .reglas()
      .filter((x) => x.estado === 'vigente' && x.automatica && (!x.hasta || x.hasta > ahora))) {
      if (!this.enGrupo(i, r.tipos, r.unidades, r.cargos) || !this.perfilesService.perfil(r.perfil)?.tipos.includes(i.tipo)) continue;
      if (this.consultaAplicativosService.deBaja(this.perfilesService.perfil(r.perfil)!.app)) continue;
      const amb = r.ambito === 'propia' ? ambitoDe(i.unidad) : r.ambito;
      if (tiene.some((a) => a.perfil === r.perfil && a.ambito === amb) || l.some((x) => x.perfil === r.perfil && x.ambito === amb))
        continue;
      l.push({ perfil: r.perfil, ambito: amb });
    }
    return l;
  }

  retirarRegla(id: string, quitarAccesos: boolean, motivo: string, actor: Actor): number {
    const r = this.consultaAccesosService.regla(id)!;
    const quitar = quitarAccesos ? this.consultaAccesosService.accesosDeRegla(id) : [];
    for (const a of quitar) this.accesosService.quitar(a.id, actor);
    this.seguridadStore.mutar((e) => (e.reglas!.find((x) => x.id === id)!.estado = 'retirada'));
    this.bitacoraService.registrar({
      tipo: 'regla_acceso',
      actor: actor.nombre,
      actorSub: actor.sub,
      aplicativo: this.perfilesService.perfil(r.perfil)?.app,
      ip: IP_LOCAL,
      detalle: `Retiró el acceso a un grupo ${id} (${this.perfilesService.perfil(r.perfil)?.nombre ?? r.perfil}). ${quitarAccesos ? `Se quitaron ${quitar.length} accesos.` : 'Quienes ya lo tenían lo conservan; ya no llega a los nuevos.'} Motivo: ${motivo}.`,
      antes: 'vigente',
      despues: 'retirada',
      resultado: 'ok',
    });
    return quitar.length;
  }
}
