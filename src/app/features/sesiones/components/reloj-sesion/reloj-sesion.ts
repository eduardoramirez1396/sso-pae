import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { duracion } from '@core/tiempo/fechas.util';
import { VigilanteService } from '../../services/vigilante.service';

@Component({
  selector: 'app-reloj-sesion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'shrink-0 whitespace-nowrap' },
  template: `
    @if (vigilanteService.restante(); as r) {
      <span
        class="reloj-sesion hidden sm:inline-flex"
        [class.por-vencer]="r.ms < 5 * 60000"
        [title]="r.motivo === 'inactividad' ? 'Se cierra si no hay actividad' : 'Duración máxima de la sesión'">
        <span class="punto-vivo"></span>
        <b class="num">{{ dur(r.ms) }}</b>
      </span>
    }
  `,
})
export class RelojSesion {
  protected readonly vigilanteService = inject(VigilanteService);

  protected readonly dur = duracion;
}
