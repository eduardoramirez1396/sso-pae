import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PasoTraza } from '../../../models/oidc-cliente.model';

@Component({
  selector: 'app-traza-ingreso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './traza-ingreso.html',
  host: { class: 'contents' },
})
export class TrazaIngreso {
  readonly traza = input.required<PasoTraza[]>();
  readonly carga = input.required<string>();
}
