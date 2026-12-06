import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Icono } from '@shared/ui/icono/icono';
import { ConsultaAccesosService } from '../../../services/consulta-accesos.service';
import { DarAccesoStore } from '../dar-acceso.store';

@Component({
  selector: 'app-persona-elegida',
  imports: [Avatar, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './persona-elegida.html',
  host: { class: 'block space-y-4' },
})
export class PersonaElegida {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly permisosService = inject(PermisosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly acceso = inject(DarAccesoStore);

  protected readonly nombreTipo = this.tiposUsuarioService.nombre;
  protected readonly sugeridos = computed(() => {
    const i = this.acceso.paraUna();
    if (!i) return null;
    const pares = this.consultaUsuariosService
      .identidades()
      .filter(
        (x) => x.sub !== i.sub && x.estado === 'activa' && x.tipo === i.tipo && (i.cargo ? x.cargo === i.cargo : x.unidad === i.unidad),
      );
    if (!pares.length) return null;
    const cuenta = new Map<string, number>();
    for (const x of pares)
      for (const pid of new Set(
        this.consultaAccesosService
          .asignacionesDe(x.sub)
          .filter((a) => !a.reemplazo)
          .map((a) => a.perfil),
      ))
        cuenta.set(pid, (cuenta.get(pid) ?? 0) + 1);
    const dables = new Set(this.acceso.dables().map((p) => p.id));
    const perfiles = [...cuenta]
      .filter(([pid, n]) => dables.has(pid) && !this.acceso.suyos().has(pid) && n / pares.length >= 0.5)
      .sort((a, b) => b[1] - a[1])
      .map(([pid]) => ({ perfil: this.perfilesService.perfil(pid)! }));
    if (!perfiles.length) return null;
    return {
      base: i.cargo ? `el cargo ${i.cargo}` : `su tipo en ${i.unidad}`,
      total: pares.length,
      perfiles,
      listos: perfiles.every((x) => this.acceso.sel().includes(x.perfil.id)),
    };
  });
  protected readonly puedeCorregir = computed(() => {
    const i = this.acceso.fija();
    return (
      !!i && this.permisosService.puede(this.acceso.yo(), 'identidades.editar', i) && this.acceso.ctx().permisos.has('accesos.asignar')
    );
  });
  protected readonly corregirQ = computed(() => {
    const q = new URLSearchParams({
      modo: 'una',
      persona: this.acceso.refPersona() ?? '',
      ...(this.acceso.appsSel().length ? { app: this.acceso.appsSel().join(',') } : {}),
    });
    return { volver: `/admin/accesos/dar?${q}` };
  });
  protected readonly yaTiene = computed(() => this.acceso.suyos().size);

  protected usarSugeridos(): void {
    const ps = (this.sugeridos()?.perfiles ?? []).map((x) => x.perfil);
    this.acceso.appsSel.update((l) => [...new Set([...l, ...ps.map((p) => p.app)])]);
    this.acceso.sel.update((l) => [...new Set([...l, ...ps.map((p) => p.id)])]);
    this.acceso.ajustarTipos();
  }
}
