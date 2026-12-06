import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Idp } from './nucleo/idp';
import { Avisos, MenuContextual } from './ui/flotantes';
import { BarraCarga, GiroPae } from './ui/carga';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MenuContextual, Avisos, BarraCarga, GiroPae],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-barra-carga />
    @if (idp.listo()) {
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
  protected readonly idp = inject(Idp);
}
