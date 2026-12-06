import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Mesa } from '@shared/escena/components/mesa/mesa';
import { FOCOS, LUCIERNAGAS } from '../../data/comedor.data';

@Component({
  selector: 'app-comedor',
  imports: [Mesa],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'comedor', 'aria-hidden': 'true' },
  templateUrl: './comedor.html',
})
export class Comedor {
  readonly luces = input(false);
  readonly lluvia = input(false);

  protected readonly focos = FOCOS;
  protected readonly luciernagas = LUCIERNAGAS;
}
