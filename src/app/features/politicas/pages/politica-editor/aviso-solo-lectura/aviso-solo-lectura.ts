import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';

@Component({
  selector: 'app-aviso-solo-lectura',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aviso-solo-lectura.html',
  host: { class: 'contents' },
})
export class AvisoSoloLectura {
  private readonly sesionesService = inject(SesionesService);
  private readonly permisosService = inject(PermisosService);
  private readonly vigilanteService = inject(VigilanteService);

  readonly tipo = input.required<string>();

  protected readonly rolNombre = computed(() => this.vigilanteService.contexto().rolNombre);
  protected readonly puedeSerOficial = computed(() =>
    this.permisosService.opciones(this.sesionesService.personaActual()?.sub ?? '', 'consola').some((o) => o.perfil === 'p-seg-oficial'),
  );
}
