import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icono } from '@shared/ui/icono/icono';
import { ItemNav } from '../../navegacion/navegacion.model';
import { MarcoStore } from '../marco.store';

@Component({
  selector: 'app-barra-inferior',
  imports: [Icono, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barra-inferior.html',
  host: { class: 'contents' },
})
export class BarraInferior {
  private readonly marco = inject(MarcoStore);

  protected readonly abajo = computed<ItemNav[]>(() => [
    ...(this.marco.admin().length ? [{ t: 'Resumen', url: '/admin', icono: 'apps' }] : []),
    { t: 'Sistemas', url: '/sistemas', icono: 'rejilla' },
    { t: 'Pedir acceso', url: '/solicitudes', icono: 'enviar' },
    { t: 'Cuenta', url: '/cuenta', icono: 'usuario' },
  ]);
}
