import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { fecha } from '@core/tiempo/fechas.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { NOMBRE_PERMISO_DELEGADO } from '@features/responsables/data/permisos-delegados.data';
import { PermisosDelegados } from '@features/responsables/models/delegacion.model';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { alternado } from '@shared/utils/alternado.util';
import { DarAccesoStore } from '../dar-acceso.store';

/**
 * Al dar acceso a una persona, decide si además administra a la gente de su unidad (responsable de accesos):
 * qué podrá hacer, con qué tipos de usuario y qué accesos podrá dar.
 */
@Component({
  selector: 'app-gestion-unidad',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gestion-unidad.html',
})
export class GestionUnidad {
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly perfilesService = inject(PerfilesService);
  protected readonly acceso = inject(DarAccesoStore);

  protected readonly NOMBRES = NOMBRE_PERMISO_DELEGADO;
  protected readonly PERMISOS = Object.keys(NOMBRE_PERMISO_DELEGADO) as (keyof PermisosDelegados)[];
  protected readonly fecha = fecha;
  protected readonly tipos = computed(() =>
    this.tiposUsuarioService.tipos().filter((t) => !t.inactivo || this.acceso.respTipos().includes(t.id)),
  );
  protected readonly apps = computed(() => this.consultaAplicativosService.clientes().filter((c) => c.estado === 'activo'));
  protected readonly privilegiados = computed(() =>
    this.perfilesService
      .catalogo()
      .filter((p) => p.privilegiado)
      .map((p) => p.nombre)
      .join(', '),
  );

  protected perfilesDe(app: string) {
    return this.perfilesService.catalogo().filter((p) => p.app === app && !p.privilegiado);
  }

  protected elegidosDe(app: string): string[] {
    return this.acceso.respPerfiles().filter((id) => this.perfilesService.perfil(id)?.app === app);
  }

  protected todosDe(app: string): void {
    this.acceso.respPerfiles.update((l) => l.filter((id) => this.perfilesService.perfil(id)?.app !== app));
  }

  protected alternarPerfil(id: string): void {
    this.acceso.respPerfiles.update((l) => alternado(l, id));
  }

  protected fijarPermiso(k: keyof PermisosDelegados, v: boolean): void {
    this.acceso.respPermisos.update((p) => ({ ...p, [k]: v }));
  }

  protected alternarTipo(t: TipoUsuarioId): void {
    this.acceso.respTipos.update((l) => alternado(l, t));
  }

  protected alternarApp(a: string): void {
    this.acceso.respApps.update((l) => alternado(l, a));
    if (!this.acceso.respApps().includes(a)) this.todosDe(a);
  }
}
