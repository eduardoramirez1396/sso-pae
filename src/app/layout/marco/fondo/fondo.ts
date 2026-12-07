import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Cielo } from '@shared/escena/components/cielo/cielo';
import { momentoActual } from '@shared/escena/utils/momento.util';
import { ARBOLES } from './fondo.data';
import { Taller } from './taller/taller';

@Component({
  selector: 'app-fondo',
  imports: [Cielo, Taller],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fondo-consola', '[class]': 'momento()', 'aria-hidden': 'true' },
  templateUrl: './fondo.html',
})
export class Fondo {
  protected readonly momento = momentoActual();
  protected readonly arboles = ARBOLES;
}
