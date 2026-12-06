import { ChangeDetectionStrategy, Component, effect, inject, untracked } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Campana } from '@features/avisos/components/campana/campana';
import { AvisosSesion } from '@features/sesiones/components/avisos-sesion/avisos-sesion';
import { MenuCuenta } from '@features/sesiones/components/menu-cuenta/menu-cuenta';
import { RelojSesion } from '@features/sesiones/components/reloj-sesion/reloj-sesion';
import { Icono } from '@shared/ui/icono/icono';
import { BarraInferior } from './barra-inferior/barra-inferior';
import { BuscadorPaginas } from './buscador-paginas/buscador-paginas';
import { Fondo } from './fondo/fondo';
import { MarcoStore } from './marco.store';
import { MenuLateral } from './menu-lateral/menu-lateral';
import { MenuMovil } from './menu-movil/menu-movil';

@Component({
  selector: 'app-marco',
  imports: [
    AvisosSesion,
    BarraInferior,
    BuscadorPaginas,
    Campana,
    Fondo,
    Icono,
    MenuCuenta,
    MenuLateral,
    MenuMovil,
    RelojSesion,
    RouterLink,
    RouterOutlet,
  ],
  host: { '(document:keydown.escape)': 'marco.menu.set(false)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marco.html',
  styleUrl: './marco.css',
  providers: [MarcoStore],
})
export class Marco {
  protected readonly marco = inject(MarcoStore);

  constructor() {
    effect(() => {
      this.marco.url();
      untracked(() => this.marco.menu.set(false));
    });
    effect(() => {
      document.documentElement.style.overflow = this.marco.menu() ? 'hidden' : '';
    });
  }
}
