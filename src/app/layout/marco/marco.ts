import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, untracked } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MenuCuenta } from '@features/ingreso/components/menu-cuenta/menu-cuenta';
import { IngresoService } from '@features/ingreso/services/ingreso.service';
import { VigilanteService } from '@features/ingreso/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';
import { BarraInferior } from './barra-inferior/barra-inferior';
import { Fondo } from './fondo/fondo';
import { MarcoStore } from './marco.store';
import { MenuLateral } from './menu-lateral/menu-lateral';
import { MenuMovil } from './menu-movil/menu-movil';

@Component({
  selector: 'app-marco',
  imports: [BarraInferior, Fondo, Icono, MenuCuenta, MenuLateral, MenuMovil, RouterLink, RouterOutlet],
  host: { '(document:keydown.escape)': 'marco.menu.set(false)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marco.html',
  styleUrl: './marco.css',
  providers: [MarcoStore],
})
export class Marco {
  protected readonly marco = inject(MarcoStore);
  protected readonly ingresoService = inject(IngresoService);

  constructor() {
    inject(DestroyRef).onDestroy(inject(VigilanteService).iniciar());
    effect(() => {
      this.marco.url();
      untracked(() => this.marco.menu.set(false));
    });
    effect(() => {
      document.documentElement.style.overflow = this.marco.menu() ? 'hidden' : '';
    });
  }
}
