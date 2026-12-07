import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IngresoService } from '@features/ingreso/services/ingreso.service';
import { Icono } from '@shared/ui/icono/icono';
import { MarcoStore } from '../marco.store';

@Component({
  selector: 'app-barra-inferior',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barra-inferior.html',
  host: { class: 'contents' },
})
export class BarraInferior {
  protected readonly marco = inject(MarcoStore);
  protected readonly ingresoService = inject(IngresoService);
}
