import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Avisos } from '@shared/ui/avisos-flotantes/avisos-flotantes';
import { BarraCarga } from '@shared/ui/barra-carga/barra-carga';
import { MenuContextual } from '@shared/ui/menu-contextual/menu-contextual';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MenuContextual, Avisos, BarraCarga],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-barra-carga />
    <router-outlet />
    <app-menu-contextual />
    <app-avisos />
  `,
})
export class App {}
