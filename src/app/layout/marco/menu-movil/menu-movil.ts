import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IngresoService } from '@features/ingreso/services/ingreso.service';
import { Icono } from '@shared/ui/icono/icono';
import { MarcoStore } from '../marco.store';

@Component({
  selector: 'app-menu-movil',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './menu-movil.html',
  host: { class: 'contents' },
})
export class MenuMovil {
  protected readonly marco = inject(MarcoStore);
  protected readonly ingresoService = inject(IngresoService);
}
