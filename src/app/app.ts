import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DatosIdpService } from '@features/demo/services/datos-idp.service';
import { Avisos } from '@shared/ui/avisos-flotantes/avisos-flotantes';
import { BarraCarga } from '@shared/ui/barra-carga/barra-carga';
import { GiroPae } from '@shared/ui/giro-pae/giro-pae';
import { MenuContextual } from '@shared/ui/menu-contextual/menu-contextual';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MenuContextual, Avisos, BarraCarga, GiroPae],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-barra-carga />
    @if (datosIdpService.listo()) {
      <router-outlet />
    } @else {
      <div class="flex min-h-dvh flex-col items-center justify-center gap-5 px-6" role="status" aria-label="Cargando el sistema">
        <app-giro-pae tam="clamp(104px, 32vw, 148px)" />
        <p class="carga-texto text-[13px] text-tenue">Preparando el sistema…</p>
      </div>
    }
    <app-menu-contextual />
    <app-avisos />
  `,
})
export class App {
  protected readonly datosIdpService = inject(DatosIdpService);
}
