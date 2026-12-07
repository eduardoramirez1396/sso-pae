import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { fecha } from '@core/tiempo/fechas.util';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { NOMBRE_PERMISO_DELEGADO } from '@features/responsables/data/permisos-delegados.data';
import { PermisosDelegados } from '@features/responsables/models/delegacion.model';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { Ayuda } from '@shared/ui/ayuda/ayuda';
import { AYUDA } from '@shared/ui/ayuda/textos-ayuda.data';
import { Icono } from '@shared/ui/icono/icono';
import { TipoUsuarioId } from '../../../models/tipo-usuario.model';
import { TiposUsuarioService } from '../../../services/tipos-usuario.service';
import { UsuarioDetalleStore } from '../usuario-detalle.store';
import { ambitoTexto } from '@features/responsables/utils/ambito.util';

@Component({
  selector: 'app-responsable-unidad',
  imports: [Ayuda, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './responsable-unidad.html',
  host: { class: 'block' },
})
export class ResponsableUnidad {
  private readonly perfilesService = inject(PerfilesService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly responsablesService = inject(ResponsablesService);
  protected readonly ficha = inject(UsuarioDetalleStore);

  /** Por qué esta persona no puede ser responsable de accesos de su unidad (unidad externa, privilegios altos, etc.). */
  protected readonly motivo = computed(() => {
    const i = this.ficha.persona();
    return i ? this.responsablesService.motivoNoOrganizador(i.sub, i.unidad) : null;
  });

  protected readonly AYUDA = AYUDA;
  protected readonly ambitoTexto = ambitoTexto;
  protected readonly fecha = fecha;

  protected permisosDe(p: PermisosDelegados): string[] {
    return (Object.keys(p) as (keyof PermisosDelegados)[]).filter((k) => p[k]).map((k) => NOMBRE_PERMISO_DELEGADO[k]);
  }

  protected tiposDe(t: TipoUsuarioId[]): string {
    return this.tiposUsuarioService.nombres(t);
  }

  protected appsDe(a: string[], perfiles: string[] = []): string {
    return a.map((x) => `${this.ficha.appNombre(x)} (${this.perfilesTexto(x, perfiles)})`).join(', ') || 'ninguno';
  }

  private perfilesTexto(app: string, perfiles: string[]): string {
    const l = perfiles
      .map((id) => this.perfilesService.perfil(id))
      .filter((p) => p?.app === app)
      .map((p) => p!.nombre);
    return l.length ? l.join(', ') : 'todos sus perfiles';
  }

  protected revocar(delegacionId: string): void {
    void this.router.navigateByUrl(this.ficha.conVolver(this.accionesService.url('revocar-delegacion', delegacionId)));
  }
}
