import { computed, inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { ReglaAcceso } from '../models/regla-acceso.model';
import { AccesosService } from './accesos.service';
import { ConsultaAccesosService } from './consulta-accesos.service';

@Injectable({ providedIn: 'root' })
export class AccesosCargoService {
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly permisosService = inject(PermisosService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly relojService = inject(RelojService);
  private readonly accesosService = inject(AccesosService);
  private readonly bitacoraService = inject(BitacoraService);

  readonly reglasCargo = computed(() => this.consultaAccesosService.reglas().filter((r) => r.cargos?.length));

  cargos(): { cargo: string; personas: number; perfiles: number }[] {
    const m = new Map<string, { personas: number; perfiles: number }>();
    for (const i of this.consultaUsuariosService.identidades())
      if (i.estado !== 'baja' && i.cargo) m.set(i.cargo, { personas: (m.get(i.cargo)?.personas ?? 0) + 1, perfiles: 0 });
    for (const r of this.reglasCargo().filter((x) => x.estado === 'vigente'))
      for (const c of r.cargos!) m.set(c, { personas: m.get(c)?.personas ?? 0, perfiles: (m.get(c)?.perfiles ?? 0) + 1 });
    return [...m].map(([cargo, v]) => ({ cargo, ...v })).sort((a, b) => a.cargo.localeCompare(b.cargo, 'es'));
  }

  personasConCargo(cargo: string): Identidad[] {
    return this.consultaUsuariosService.identidades().filter((i) => i.estado !== 'baja' && i.cargo === cargo);
  }

  problemaPerfilCargo(d: { cargo: string; perfil: string; ambito: string }): string | null {
    const cargo = d.cargo.trim();
    if (cargo.length < 3) return 'Elige o escribe el cargo.';
    const p = this.perfilesService.perfil(d.perfil);
    if (!p) return 'Elige el perfil.';
    if (p.privilegiado) return 'Los perfiles del sistema de seguridad se dan uno por uno, no por cargo.';
    if (this.consultaAplicativosService.deBaja(p.app)) return `${this.consultaAplicativosService.cliente(p.app)!.nombre} está de baja.`;
    if (!d.ambito) return 'Elige el ámbito.';
    if (d.ambito !== 'propia' && !this.unidadesService.ambitos().includes(d.ambito)) return 'Ese ámbito no existe.';
    const delCargo = this.reglasCargo().filter((r) => r.estado === 'vigente' && r.cargos!.includes(cargo));
    if (delCargo.some((r) => r.perfil === d.perfil && r.ambito === d.ambito)) return `Este cargo ya recibe ${p.nombre} con ese ámbito.`;
    return null;
  }

  darPerfilACargo(
    d: { cargo: string; perfil: string; ambito: string; motivo: string; actuales: boolean },
    actor: Actor,
  ): { regla: string; dados: number; omitidos: number } {
    if (!this.permisosService.contexto(actor.sub).permisos.has('cargos'))
      throw new Error('No tienes permiso para definir perfiles por cargo.');
    const problema = this.problemaPerfilCargo(d);
    if (problema) throw new Error(problema);
    if (d.motivo.trim().length < 10) throw new Error('Explica el motivo (al menos 10 caracteres).');
    const cargo = d.cargo.trim();
    const p = this.perfilesService.perfil(d.perfil)!;
    const id = `R-${String((this.seguridadStore.valor().reglas ?? []).length + 1).padStart(2, '0')}`;
    const r: ReglaAcceso = {
      id,
      perfil: d.perfil,
      tipos: [],
      unidades: [],
      cargos: [cargo],
      ambito: d.ambito,
      automatica: true,
      motivo: d.motivo.trim(),
      creada: this.relojService.ahora(),
      creadaPor: actor.nombre,
      estado: 'vigente',
    };
    this.seguridadStore.mutar((e) => (e.reglas = [...(e.reglas ?? []), r]));
    let dados = 0;
    let omitidos = 0;
    if (d.actuales) {
      const subs = this.personasConCargo(cargo)
        .filter((i) => i.estado === 'activa')
        .map((i) => i.sub);
      for (const x of this.accesosService.revisarDestinos(d.perfil, subs, d.ambito, actor.sub)) {
        if (x.estado === 'dar') {
          this.accesosService.asignar(x.sub, d.perfil, x.ambito, actor, { regla: id, origen: 'cargo' });
          dados++;
        } else if (x.estado === 'no') omitidos++;
      }
    }
    this.bitacoraService.registrar({
      tipo: 'regla_acceso',
      actor: actor.nombre,
      actorSub: actor.sub,
      aplicativo: p.app,
      ip: IP_LOCAL,
      detalle: `Perfil por cargo ${id}: quien sea ${cargo} recibe ${p.nombre} en ${d.ambito === 'propia' ? 'su unidad' : d.ambito}. ${d.actuales ? `Se dio a ${dados} ${dados === 1 ? 'persona' : 'personas'} que ya tenían el cargo.` : 'Solo para quienes lleguen después.'} Motivo: ${r.motivo}`,
      antes: '—',
      despues: 'vigente',
      resultado: 'ok',
    });
    return { regla: id, dados, omitidos };
  }
}
