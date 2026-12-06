import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { RefsService } from '@core/navegacion/refs.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';
import { PerfilEditorStore } from '../perfil-editor.store';

@Component({
  selector: 'app-cabecera-perfil',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cabecera-perfil.html',
  host: { class: 'contents' },
})
export class CabeceraPerfil {
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  protected readonly origenesService = inject(OrigenesService);
  private readonly refsService = inject(RefsService);
  private readonly vigilanteService = inject(VigilanteService);
  protected readonly editor = inject(PerfilEditorStore);

  protected readonly nombreOriginal = computed(() => this.editor.perfiles().find((p) => p.id === this.editor.seleccion())?.nombre ?? '');
  protected readonly puedeDar = computed(() => this.vigilanteService.contexto().permisos.has('accesos.asignar'));

  protected refPerfil(id: string): string {
    return this.refsService.de('perfil', id);
  }

  protected llegaSolo(id: string): string {
    return this.consultaAccesosService
      .reglas()
      .filter((r) => r.estado === 'vigente' && r.perfil === id)
      .map((r) => (r.cargos?.length ? `quien sea ${r.cargos.join(', ')}` : `${r.unidades.join(', ') || 'todas las unidades'}`))
      .join('; ');
  }
}
