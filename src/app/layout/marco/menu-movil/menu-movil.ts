import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Icono } from '@shared/ui/icono/icono';
import { MI_ESPACIO } from '../../navegacion/navegacion.data';
import { MarcoStore } from '../marco.store';

@Component({
  selector: 'app-menu-movil',
  imports: [Avatar, Icono, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './menu-movil.html',
  host: { class: 'contents' },
})
export class MenuMovil {
  protected readonly sesionesService = inject(SesionesService);
  private readonly interfazService = inject(InterfazService);
  protected readonly marco = inject(MarcoStore);

  protected readonly MI_ESPACIO = MI_ESPACIO;

  protected salirDesdeMenu(): void {
    this.marco.menu.set(false);
    this.interfazService.confirmarSalida();
  }
}
