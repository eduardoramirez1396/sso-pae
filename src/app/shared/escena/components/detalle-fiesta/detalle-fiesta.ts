import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Fiesta } from '../../models/fiesta.model';

@Component({
  selector: '[app-detalle-fiesta]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalle-fiesta.html',
})
export class DetalleFiesta {
  readonly fiesta = input.required<Fiesta>();
  readonly piel = input.required<string>();
  readonly manga = input.required<string>();
  readonly flor = input<string>();
  readonly alReves = input(false);
}
